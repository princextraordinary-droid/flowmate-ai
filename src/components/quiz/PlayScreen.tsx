import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { AnswerResult, useQuizRoom } from '@/hooks/useQuizRoom';
import { Leaderboard, OPTION_STYLES, TimerBadge, useCountdown } from './quizUi';

interface Props {
  roomId: string;
  onExit: () => void;
  embedded?: boolean; // shown inside the host screen
}

const PlayScreen: React.FC<Props> = ({ roomId, onExit, embedded }) => {
  const { user } = useAuth();
  const q = useQuizRoom(roomId);
  const { room, players, answers } = q;
  const me = players.find((p) => p.user_id === user?.id);
  const mine = useMemo(() => answers.filter((a) => a.player_id === me?.id), [answers, me?.id]);

  // ---- race (self-paced) state ----
  const [localDone, setLocalDone] = useState<Set<number>>(new Set());
  const [feedback, setFeedback] = useState<(AnswerResult & { choice: number }) | null>(null);
  const [startInfo, setStartInfo] = useState<{ index: number; at: number } | null>(null);
  const sending = useRef(false);

  const doneSet = useMemo(() => new Set([...mine.map((a) => a.question_index), ...localDone]), [mine, localDone]);
  const total = room?.questions.length ?? 0;
  const selfIndex = useMemo(() => {
    for (let i = 0; i < total; i++) if (!doneSet.has(i)) return i;
    return total;
  }, [doneSet, total]);

  const raceActive = room?.mode === 'self' && room.status === 'running' && selfIndex < total && !feedback;
  // Start each question's clock when it appears. The index check stops a stale start time
  // from the previous question causing an instant "time's up".
  useEffect(() => {
    if (raceActive && startInfo?.index !== selfIndex) setStartInfo({ index: selfIndex, at: q.serverNow() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raceActive, selfIndex, startInfo?.index]);
  const startedAt = startInfo && startInfo.index === selfIndex ? startInfo.at : null;

  // ---- live state ----
  const liveStart = room?.question_started_at ? new Date(room.question_started_at).getTime() : null;
  const liveQ = room?.mode === 'live' ? room.questions[room.current_index] : undefined;
  const raceQ = room?.mode === 'self' ? room.questions[selfIndex] : undefined;
  const activeQ = room?.mode === 'live' ? liveQ : raceQ;
  const countStart = room?.mode === 'live' ? liveStart : startedAt;
  const countActive = room?.mode === 'live' ? room?.status === 'question' : !!raceActive;
  const left = useCountdown(countStart, activeQ?.seconds ?? 20, q.serverNow, countActive);

  const myLive = room && me ? mine.find((a) => a.question_index === room.current_index) : undefined;

  const submit = async (index: number, choice: number) => {
    if (sending.current || !room) return;
    sending.current = true;
    const ms = room.mode === 'self' && startedAt ? q.serverNow() - startedAt : 0;
    const res = await q.answer(index, choice, ms);
    sending.current = false;
    if (!res) return;
    if (room.mode === 'self') {
      setFeedback({ ...res, choice });
      setTimeout(() => {
        setLocalDone((prev) => new Set(prev).add(index));
        setFeedback(null);
      }, 1400);
    }
  };

  // Race mode: time ran out without an answer -> record a miss and move on.
  useEffect(() => {
    if (raceActive && left <= 0 && !sending.current) submit(selfIndex, -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, raceActive]);

  if (q.loading) return <div className="flex justify-center py-24"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  if (!room || !me) return (
    <div className="text-center py-24 space-y-3">
      <p>{q.error ?? 'You are not in this room.'}</p>
      <Button onClick={onExit}>Back</Button>
    </div>
  );

  const rank = [...players].sort((a, b) => b.score - a.score).findIndex((p) => p.id === me.id) + 1;
  const OptionButtons: React.FC<{ onPick?: (i: number) => void; chosen?: number; correct?: number | null; options: string[] }> = ({ onPick, chosen, correct, options }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {options.map((o, i) => {
        const isCorrect = correct != null && i === correct;
        const isWrongChoice = correct != null && chosen === i && i !== correct;
        return (
          <button key={i} disabled={!onPick} onClick={() => onPick?.(i)}
            className={`${OPTION_STYLES[i].bg} text-white rounded-2xl p-4 min-h-[76px] flex items-center gap-3 text-left font-semibold transition-opacity
              ${chosen === i ? `ring-4 ${OPTION_STYLES[i].ring}` : ''} ${correct != null && !isCorrect ? 'opacity-40' : ''} ${isCorrect ? 'ring-4 ring-emerald-300' : ''}`}>
            <span className="font-black text-xl w-6">{OPTION_STYLES[i].letter}</span>
            <span className="flex-1">{o}</span>
            {isCorrect && <Check />}
            {isWrongChoice && <X />}
          </button>
        );
      })}
    </div>
  );

  const header = !embedded && (
    <div className="flex items-center gap-2 mb-4">
      <Button variant="ghost" size="icon" onClick={onExit} aria-label="Leave"><ArrowLeft /></Button>
      <div className="min-w-0 flex-1">
        <p className="font-bold truncate">{room.title}</p>
        <p className="text-xs text-muted-foreground">Playing as {me.nickname}</p>
      </div>
      <div className="text-right">
        <p className="font-black tabular-nums leading-none">{me.score}</p>
        <p className="text-[11px] text-muted-foreground">points</p>
      </div>
    </div>
  );

  let body: React.ReactNode = null;

  if (room.status === 'lobby') {
    body = (
      <div className="glass-dark rounded-3xl p-8 text-center space-y-2">
        <p className="text-2xl font-black">You’re in!</p>
        <p className="text-muted-foreground">Waiting for the host to start…</p>
        <p className="text-sm pt-2">{players.length} {players.length === 1 ? 'player' : 'players'} so far</p>
      </div>
    );
  } else if (room.status === 'finished') {
    body = (
      <div className="space-y-4 text-center">
        <div className="glass-dark rounded-3xl p-6">
          <p className="text-sm text-muted-foreground">You finished</p>
          <p className="text-5xl font-black my-1">#{rank}</p>
          <p className="font-semibold">{me.score} points</p>
        </div>
        <Leaderboard players={players} meId={user?.id} totalQuestions={room.questions.length} />
        {!embedded && <Button className="w-full" onClick={onExit}>Done</Button>}
      </div>
    );
  } else if (room.mode === 'live') {
    if (room.status === 'question' && liveQ) {
      body = (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">Question {room.current_index + 1} of {total}</p>
          <div className="glass-dark rounded-3xl p-5 text-center text-xl font-bold">{liveQ.text}</div>
          {myLive ? (
            <>
              <OptionButtons options={liveQ.options} chosen={myLive.choice} />
              <p className="text-center text-muted-foreground">Answer locked in. Waiting for the others…</p>
            </>
          ) : left <= 0 ? (
            <p className="text-center text-xl font-bold py-8">Time’s up!</p>
          ) : (
            <>
              <TimerBadge left={left} total={liveQ.seconds} />
              <OptionButtons options={liveQ.options} onPick={(i) => submit(room.current_index, i)} />
            </>
          )}
        </div>
      );
    } else if (room.status === 'reveal' && liveQ) {
      body = (
        <div className="space-y-4">
          <div className={`rounded-3xl p-6 text-center ${myLive?.correct ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
            <p className="text-3xl font-black">{myLive ? (myLive.correct ? 'Correct!' : 'Not quite') : 'No answer'}</p>
            {myLive?.correct && <p className="mt-1 font-semibold">+{myLive.points} points</p>}
            <p className="text-sm text-muted-foreground mt-2">You are #{rank} with {me.score} points</p>
          </div>
          <OptionButtons options={liveQ.options} chosen={myLive?.choice} correct={room.reveal_index} />
          <p className="text-center text-muted-foreground text-sm">Waiting for the next question…</p>
        </div>
      );
    }
  } else {
    // race / self-paced
    if (selfIndex >= total) {
      body = (
        <div className="space-y-4 text-center">
          <div className="glass-dark rounded-3xl p-6">
            <p className="text-2xl font-black">All done!</p>
            <p className="text-muted-foreground">You scored {me.score}. The board updates as others finish.</p>
          </div>
          <Leaderboard players={players} meId={user?.id} totalQuestions={total} title="Live leaderboard" />
        </div>
      );
    } else if (raceQ) {
      body = (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">Question {selfIndex + 1} of {total}</p>
          <div className="glass-dark rounded-3xl p-5 text-center text-xl font-bold">{raceQ.text}</div>
          {feedback ? (
            <>
              <div className={`rounded-2xl p-3 text-center font-bold ${feedback.is_correct ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                {feedback.choice === -1 ? 'Time’s up' : feedback.is_correct ? `Correct! +${feedback.earned}` : 'Not quite'}
              </div>
              <OptionButtons options={raceQ.options} chosen={feedback.choice} />
            </>
          ) : (
            <>
              <TimerBadge left={left} total={raceQ.seconds} />
              <OptionButtons options={raceQ.options} onPick={(i) => submit(selfIndex, i)} />
            </>
          )}
        </div>
      );
    }
  }

  return (
    <div className="pb-8">
      {header}
      {q.error && <p className="text-sm text-destructive mb-3">{q.error}</p>}
      {body}
    </div>
  );
};

export default PlayScreen;
