import React, { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { QuizPlayer } from '@/lib/quizBuilder';

// Flowmate's own answer colours and letters (deliberately not Kahoot's shapes or palette).
export const OPTION_STYLES = [
  { bg: 'bg-violet-600', ring: 'ring-violet-300', letter: 'A' },
  { bg: 'bg-cyan-600', ring: 'ring-cyan-300', letter: 'B' },
  { bg: 'bg-orange-500', ring: 'ring-orange-300', letter: 'C' },
  { bg: 'bg-pink-600', ring: 'ring-pink-300', letter: 'D' },
];

/** Seconds left, counting down from a start time on the server's clock. */
export function useCountdown(startMs: number | null, seconds: number, serverNow: () => number, active: boolean): number {
  const calc = () => (startMs == null ? seconds : Math.max(0, seconds - (serverNow() - startMs) / 1000));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (!active) return;
    const t = setInterval(() => setLeft(calc()), 200);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startMs, seconds, active]);
  return left;
}

export const TimerBadge: React.FC<{ left: number; total: number }> = ({ left, total }) => {
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  return (
    <div className="w-full">
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div className={`h-full transition-[width] duration-200 ${pct < 25 ? 'bg-red-500' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-center text-3xl font-black tabular-nums mt-2">{Math.ceil(left)}</p>
    </div>
  );
};

export const Leaderboard: React.FC<{
  players: QuizPlayer[];
  meId?: string;
  limit?: number;
  totalQuestions?: number;
  title?: string;
}> = ({ players, meId, limit, totalQuestions, title }) => {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname));
  const shown = limit ? sorted.slice(0, limit) : sorted;
  return (
    <div className="glass-dark rounded-3xl p-4">
      {title && <p className="text-sm font-semibold mb-2 text-muted-foreground">{title}</p>}
      {shown.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">No players yet.</p>}
      <ol className="space-y-1.5">
        {shown.map((p, i) => (
          <li key={p.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${p.user_id === meId ? 'bg-primary/20 ring-1 ring-primary/50' : 'bg-white/5'}`}>
            <span className="w-6 text-center font-black text-sm">{i === 0 ? <Crown size={16} className="text-amber-400 inline" /> : i + 1}</span>
            <span className="flex-1 min-w-0 truncate font-medium">{p.nickname}</span>
            {totalQuestions != null && <span className="text-xs text-muted-foreground">{p.answered}/{totalQuestions}</span>}
            <span className="font-black tabular-nums">{p.score}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
