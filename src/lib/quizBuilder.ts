import type { CardRow } from './studyQueue';

export interface QuizQuestion {
  text: string;
  options: string[]; // 2 to 4
  correct: number; // index into options
  seconds: number;
}

export type RoomMode = 'live' | 'self';
export type RoomStatus = 'lobby' | 'question' | 'reveal' | 'running' | 'finished';

export interface RoomQuestion {
  text: string;
  options: string[];
  seconds: number;
}

export interface QuizRoom {
  id: string;
  code: string;
  host_id: string;
  title: string;
  mode: RoomMode;
  status: RoomStatus;
  questions: RoomQuestion[];
  current_index: number;
  question_started_at: string | null;
  reveal_index: number | null;
  created_at: string;
}

export interface QuizPlayer {
  id: string;
  room_id: string;
  user_id: string;
  nickname: string;
  score: number;
  answered: number;
}

export interface QuizAnswer {
  player_id: string;
  question_index: number;
  choice: number;
  correct: boolean;
  points: number;
}

export const TIME_CHOICES = [5, 10, 20, 30, 60, 90];

export const blankQuestion = (seconds = 20): QuizQuestion => ({ text: '', options: ['', '', '', ''], correct: 0, seconds });

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const CLOZE_RE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Turn one card into { question, answer } (or null when it makes a poor quiz question). */
function cardToPair(c: CardRow): { q: string; a: string } | null {
  if (c.card_type === 'cloze') {
    let answer = '';
    const q = c.front.replace(CLOZE_RE, (_m, n, ans) => {
      if (parseInt(n, 10) === c.ord) {
        answer = ans;
        return '_____';
      }
      return ans;
    });
    return answer ? { q: clip(clean(q), 220), a: clip(clean(answer), 80) } : null;
  }
  if (!c.front.trim() || !c.back.trim()) return null;
  return { q: clip(clean(c.front), 220), a: clip(clean(c.back), 80) };
}

/**
 * Build multiple-choice questions from flashcards.
 * Wrong answers are borrowed from other cards in the same selection.
 */
export function questionsFromCards(cards: CardRow[], max = 20, seconds = 20): QuizQuestion[] {
  const pairs = shuffle(cards.filter((c) => !c.suspended))
    .map(cardToPair)
    .filter((p): p is { q: string; a: string } => !!p);
  const pool = [...new Map(pairs.map((p) => [p.a.toLowerCase(), p.a])).values()];
  if (pool.length < 2) return [];

  const out: QuizQuestion[] = [];
  for (const p of pairs) {
    if (out.length >= max) break;
    const wrong = shuffle(pool.filter((a) => a.toLowerCase() !== p.a.toLowerCase())).slice(0, 3);
    if (wrong.length < 1) continue;
    const options = shuffle([p.a, ...wrong]);
    out.push({ text: p.q, options, correct: options.indexOf(p.a), seconds });
  }
  return out;
}

/** Drop blank answers, keep the correct index pointing at the same answer. Returns an error message if invalid. */
export function cleanQuestions(questions: QuizQuestion[]): { questions: QuizQuestion[]; error?: string } {
  const out: QuizQuestion[] = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const text = q.text.trim();
    if (!text) return { questions: [], error: `Question ${i + 1} has no text.` };
    const kept = q.options.map((o, idx) => ({ o: o.trim(), idx })).filter((x) => x.o);
    if (kept.length < 2) return { questions: [], error: `Question ${i + 1} needs at least 2 answers.` };
    const correct = kept.findIndex((x) => x.idx === q.correct);
    if (correct < 0) return { questions: [], error: `Question ${i + 1}: mark which answer is correct.` };
    out.push({ text, options: kept.map((x) => x.o), correct, seconds: q.seconds });
  }
  if (out.length === 0) return { questions: [], error: 'Add at least one question.' };
  return { questions: out };
}

/** Same formula the server uses, for showing a points preview. */
export function pointsFor(ms: number, seconds: number): number {
  const frac = Math.min(1, Math.max(0, ms / (seconds * 1000)));
  return Math.round(1000 * (1 - frac / 2));
}
