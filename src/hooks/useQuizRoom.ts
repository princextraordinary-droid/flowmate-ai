import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { QuizAnswer, QuizPlayer, QuizRoom } from '@/lib/quizBuilder';

const db = supabase as any;

export interface AnswerResult {
  is_correct: boolean;
  earned: number;
  new_total: number;
}

/** Live view of one quiz room: realtime updates plus a short poll as a safety net. */
export function useQuizRoom(roomId: string | null) {
  const [room, setRoom] = useState<QuizRoom | null>(null);
  const [players, setPlayers] = useState<QuizPlayer[]>([]);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const offset = useRef(0); // serverNow - clientNow, in ms

  const load = useCallback(async () => {
    if (!roomId) return;
    const [r, p, a] = await Promise.all([
      db.from('quiz_rooms').select('*').eq('id', roomId).maybeSingle(),
      db.from('quiz_players').select('*').eq('room_id', roomId).order('score', { ascending: false }),
      db.from('quiz_answers').select('player_id,question_index,choice,correct,points').eq('room_id', roomId),
    ]);
    if (r.error) setError(r.error.message);
    if (r.data) setRoom(r.data);
    if (p.data) setPlayers(p.data);
    if (a.data) setAnswers(a.data);
    setLoading(false);
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return;
    let alive = true;
    (async () => {
      const t0 = Date.now();
      const { data } = await db.rpc('quiz_now');
      if (data && alive) offset.current = new Date(data).getTime() - (t0 + Date.now()) / 2;
    })();
    load();
    const channel = db
      .channel(`quiz-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_rooms', filter: `id=eq.${roomId}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_players', filter: `room_id=eq.${roomId}` }, load)
      .subscribe();
    const poll = setInterval(load, 2500);
    return () => {
      alive = false;
      clearInterval(poll);
      db.removeChannel(channel);
    };
  }, [roomId, load]);

  /** "Now" on the server's clock, so every phone counts down together. */
  const serverNow = () => Date.now() + offset.current;

  const advance = async () => {
    const { error: e } = await db.rpc('quiz_advance', { p_room: roomId });
    if (e) setError(e.message);
    await load();
  };
  const end = async () => {
    const { error: e } = await db.rpc('quiz_end', { p_room: roomId });
    if (e) setError(e.message);
    await load();
  };
  const answer = async (index: number, choice: number, ms: number): Promise<AnswerResult | null> => {
    const { data, error: e } = await db.rpc('quiz_answer', { p_room: roomId, p_index: index, p_choice: choice, p_ms: Math.round(ms) });
    if (e) {
      setError(e.message);
      return null;
    }
    load();
    return (Array.isArray(data) ? data[0] : data) as AnswerResult;
  };

  return { room, players, answers, loading, error, setError, serverNow, advance, end, answer, reload: load };
}
