import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Play, SkipForward, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useQuizRoom } from '@/hooks/useQuizRoom';
import { Leaderboard, OPTION_STYLES, TimerBadge, useCountdown } from './quizUi';
import PlayScreen from './PlayScreen';

const HostScreen: React.FC<{ roomId: string; onExit: () => void }> = ({ roomId, onExit }) => {
  const { user } = useAuth();
  const q = useQuizRoom(roomId);
  const { room, players, answers } = q;
  const [tab, setTab] = useState<'host' | 'play'>('host');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const autoRevealed = useRef<number>(-1);

  const startMs = room?.question_started_at ? new Date(room.question_started_at).getTime() : null;
  const cur = room?.questions[room.current_index];
  const left = useCountdown(startMs, cur?.seconds ?? 20, q.serverNow, room?.status === 'question');
  const answeredNow = room ? answers.filter((a) => a.question_index === room.current_index).length : 0;
  const amPlayer = players.some((p) => p.user_id === user?.id);

  // Reveal automatically when time runs out (the host's phone drives the game).
  useEffect(() => {
    if (room?.status === 'question' && left <= 0 && autoRevealed.current !== room.current_index) {
      autoRevealed.current = room.current_index;
      q.advance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, room?.status, room?.current_index]);

  if (q.loading) return <div className="flex justify-center py-24"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  if (!room) return (
    <div className="text-center py-24 space-y-3">
      <p>This room could not be found.</p>
      <Button onClick={onExit}>Back</Button>
    </div>
  );
  if (room.host_id !== user?.id) return <PlayScreen roomId={roomId} onExit={onExit} />;

  const total = room.questions.length;
  const live = room.mode === 'live';

  const body = (() => {
    if (room.status === 'lobby') {
      return (
        <div className="space-y-5 text-center">
          <div className="glass-dark rounded-3xl p-6">
            <p className="text-sm text-muted-foreground">Join in Flowmate: Study, then Quiz, then enter this code</p>
            <p className="text-6xl font-black tracking-[0.25em] mt-2 tabular-nums">{room.code}</p>
            <p className="text-sm mt-3 text-muted-foreground">{live ? 'Live mode: you move the questions along' : 'Race mode: everyone plays at their own pace'}</p>
          </div>
          <div className="glass-dark rounded-3xl p-4">
            <p className="flex items-center justify-center gap-2 font-semibold mb-2"><Users size={18} /> {players.length} {players.length === 1 ? 'player' : 'players'}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {players.map((p) => <span key={p.id} className="px-3 py-1 rounded-full bg-white/10 text-sm">{p.nickname}</span>)}
              {players.length === 0 && <span className="text-sm text-muted-foreground">Waiting for players to join…</span>}
            </div>
          </div>
          <Button size="lg" className="w-full h-14" disabled={players.length === 0} onClick={q.advance}><Play /> {live ? 'Start quiz' : 'Start race'}</Button>
        </div>
      );
    }

    if (live && room.status === 'question' && cur) {
      return (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">Question {room.current_index + 1} of {total}</p>
          <div className="glass-dark rounded-3xl p-6 text-center text-2xl font-bold">{cur.text}</div>
          <TimerBadge left={left} total={cur.seconds} />
          <div className="grid grid-cols-2 gap-3">
            {cur.options.map((o, i) => (
              <div key={i} className={`${OPTION_STYLES[i].bg} text-white rounded-2xl p-4 min-h-[72px] flex items-center gap-3 font-semibold`}>
                <span className="font-black text-lg">{OPTION_STYLES[i].letter}</span><span>{o}</span>
              </div>
            ))}
          </div>
          <p className="text-center text-muted-foreground">{answeredNow} of {players.length} answered</p>
          <Button variant="secondary" className="w-full" onClick={q.advance}><SkipForward /> Show answer now</Button>
        </div>
      );
    }

    if (live && room.status === 'reveal' && cur) {
      const counts = cur.options.map((_, i) => answers.filter((a) => a.question_index === room.current_index && a.choice === i).length);
      const maxC = Math.max(1, ...counts);
      return (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">Question {room.current_index + 1} of {total}</p>
          <div className="glass-dark rounded-3xl p-5 text-center text-xl font-bold">{cur.text}</div>
          <div className="space-y-2">
            {cur.options.map((o, i) => (
              <div key={i} className={`rounded-2xl p-3 flex items-center gap-3 ${i === room.reveal_index ? 'ring-4 ring-emerald-400 bg-emerald-500/20' : 'bg-white/5 opacity-70'}`}>
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center font-black text-white ${OPTION_STYLES[i].bg}`}>{OPTION_STYLES[i].letter}</span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-medium">{o}{i === room.reveal_index ? '  ✓' : ''}</span>
                  <span className="block h-1.5 mt-1 rounded-full bg-white/10 overflow-hidden"><span className={`block h-full ${OPTION_STYLES[i].bg}`} style={{ width: `${(counts[i] / maxC) * 100}%` }} /></span>
                </span>
                <span className="font-bold tabular-nums">{counts[i]}</span>
              </div>
            ))}
          </div>
          <Leaderboard players={players} meId={user?.id} limit={5} title="Top players" />
          <Button size="lg" className="w-full h-14" onClick={q.advance}>{room.current_index + 1 >= total ? 'Show final results' : 'Next question'}</Button>
        </div>
      );
    }

    if (room.status === 'running') {
      return (
        <div className="space-y-4">
          <p className="text-center text-muted-foreground">Everyone is playing at their own pace. The board updates live.</p>
          <Leaderboard players={players} meId={user?.id} totalQuestions={total} title={`Code ${room.code}`} />
          {confirmEnd ? (
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmEnd(false)}>Keep playing</Button>
              <Button variant="destructive" className="flex-1" onClick={q.advance}>End now</Button>
            </div>
          ) : (
            <Button variant="secondary" className="w-full" onClick={() => setConfirmEnd(true)}>End game</Button>
          )}
        </div>
      );
    }

    if (room.status === 'finished') {
      return (
        <div className="space-y-4 text-center">
          <p className="text-2xl font-black">Final results</p>
          <Leaderboard players={players} meId={user?.id} totalQuestions={total} />
          <Button className="w-full" onClick={onExit}>Done</Button>
        </div>
      );
    }
    return null;
  })();

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 mb-4">
        <Button variant="ghost" size="icon" onClick={onExit} aria-label="Leave"><ArrowLeft /></Button>
        <div className="min-w-0 flex-1">
          <p className="font-bold truncate">{room.title}</p>
          <p className="text-xs text-muted-foreground">Code {room.code} · {total} questions</p>
        </div>
        {room.status !== 'finished' && room.status !== 'lobby' && live && (
          <Button size="sm" variant="ghost" onClick={q.end}>End</Button>
        )}
      </div>
      {amPlayer && room.status !== 'lobby' && room.status !== 'finished' && (
        <div className="flex gap-2 mb-4">
          {(['host', 'play'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-full py-2 text-sm font-semibold border ${tab === t ? 'bg-primary text-primary-foreground border-primary' : 'border-border'}`}>
              {t === 'host' ? 'Host view' : 'My answers'}
            </button>
          ))}
        </div>
      )}
      {q.error && <p className="text-sm text-destructive mb-3">{q.error}</p>}
      {tab === 'play' && amPlayer ? <PlayScreen roomId={roomId} onExit={onExit} embedded /> : body}
    </div>
  );
};

export default HostScreen;
