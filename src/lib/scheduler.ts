// Flowmate spaced-repetition scheduler (Anki v2 "SM-2 style" behaviour).
// Pure functions: no React, no network. Times in ms, intervals in days.

export type CardState = 'new' | 'learning' | 'review' | 'relearning';
export type Rating = 1 | 2 | 3 | 4; // 1 Again, 2 Hard, 3 Good, 4 Easy

export interface SchedCard {
  state: CardState;
  step: number;
  due: string; // ISO
  interval_days: number;
  ease: number; // per mille, 2500 = 250%
  reps: number;
  lapses: number;
}

export interface SchedOptions {
  learning_steps: string; // e.g. "1 10"  (minutes; suffix m/h/d allowed)
  relearning_steps: string; // e.g. "10"
  graduating_interval: number; // days
  easy_interval: number; // days
  starting_ease: number; // per mille
}

export const DEFAULT_OPTIONS: SchedOptions = {
  learning_steps: '1 10',
  relearning_steps: '10',
  graduating_interval: 1,
  easy_interval: 4,
  starting_ease: 2500,
};

const MIN = 60_000;
const DAY = 86_400_000;
const MIN_EASE = 1300;
const HARD_FACTOR = 1.2;
const EASY_BONUS = 1.3;

/** "1 10 1h" -> minutes [1, 10, 60] */
export function parseSteps(text: string): number[] {
  return text
    .split(/[\s,]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .map((t) => {
      const m = t.match(/^(\d+(?:\.\d+)?)([mhd]?)$/);
      if (!m) return NaN;
      const n = parseFloat(m[1]);
      return m[2] === 'h' ? n * 60 : m[2] === 'd' ? n * 1440 : n;
    })
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfDay(d: Date): Date {
  const x = startOfDay(d);
  x.setDate(x.getDate() + 1);
  return new Date(x.getTime() - 1);
}

/** Review cards are due on a calendar day, not at a clock time. */
export function dueOnDay(now: Date, days: number): string {
  const x = startOfDay(now);
  x.setDate(x.getDate() + days);
  return x.toISOString();
}

const inMinutes = (now: Date, minutes: number) => new Date(now.getTime() + minutes * MIN).toISOString();

export function schedule(card: SchedCard, rating: Rating, opts: SchedOptions, now: Date): SchedCard {
  const learn = parseSteps(opts.learning_steps);
  const relearn = parseSteps(opts.relearning_steps);
  const next: SchedCard = { ...card, reps: card.reps + 1 };

  const graduate = (days: number): SchedCard => ({
    ...next,
    state: 'review',
    step: 0,
    interval_days: days,
    due: dueOnDay(now, days),
    ease: card.state === 'new' || card.state === 'learning' ? opts.starting_ease : next.ease,
  });

  // ---- New + learning ----
  if (card.state === 'new' || card.state === 'learning') {
    if (learn.length === 0) return graduate(rating === 4 ? opts.easy_interval : opts.graduating_interval);
    const step = card.state === 'new' ? 0 : Math.min(card.step, learn.length - 1);
    if (rating === 1) return { ...next, state: 'learning', step: 0, due: inMinutes(now, learn[0]) };
    if (rating === 2) {
      let delay: number;
      if (step === 0) delay = learn.length > 1 ? (learn[0] + learn[1]) / 2 : learn[0] * 1.5;
      else delay = learn[step];
      return { ...next, state: 'learning', step, due: inMinutes(now, delay) };
    }
    if (rating === 3) {
      if (step + 1 < learn.length) return { ...next, state: 'learning', step: step + 1, due: inMinutes(now, learn[step + 1]) };
      return graduate(opts.graduating_interval);
    }
    return graduate(opts.easy_interval);
  }

  // ---- Relearning (after a lapse) ----
  if (card.state === 'relearning') {
    if (relearn.length === 0) return graduate(Math.max(1, card.interval_days));
    const step = Math.min(card.step, relearn.length - 1);
    if (rating === 1) return { ...next, state: 'relearning', step: 0, due: inMinutes(now, relearn[0]) };
    if (rating === 2) return { ...next, state: 'relearning', step, due: inMinutes(now, relearn[step]) };
    if (rating === 3) {
      if (step + 1 < relearn.length) return { ...next, state: 'relearning', step: step + 1, due: inMinutes(now, relearn[step + 1]) };
      return graduate(Math.max(1, card.interval_days));
    }
    return graduate(Math.max(1, card.interval_days) + 1);
  }

  // ---- Review ----
  const ivl = Math.max(1, card.interval_days);
  const ease = card.ease;
  if (rating === 1) {
    const lapsed: SchedCard = { ...next, lapses: card.lapses + 1, ease: Math.max(MIN_EASE, ease - 200), interval_days: 1 };
    if (relearn.length === 0) return { ...lapsed, state: 'review', step: 0, due: dueOnDay(now, 1) };
    return { ...lapsed, state: 'relearning', step: 0, due: inMinutes(now, relearn[0]) };
  }
  const hard = Math.max(ivl + 1, Math.round(ivl * HARD_FACTOR));
  const good = Math.max(hard + 1, Math.round((ivl * ease) / 1000));
  const easy = Math.max(good + 1, Math.round((ivl * ease * EASY_BONUS) / 1000));
  if (rating === 2) return { ...next, state: 'review', step: 0, interval_days: hard, ease: Math.max(MIN_EASE, ease - 150), due: dueOnDay(now, hard) };
  if (rating === 3) return { ...next, state: 'review', step: 0, interval_days: good, due: dueOnDay(now, good) };
  return { ...next, state: 'review', step: 0, interval_days: easy, ease: ease + 150, due: dueOnDay(now, easy) };
}

/** "10m", "3h", "4d", "1.5mo", "1.2y" */
export function formatDelay(ms: number): string {
  if (ms < MIN) return '<1m';
  const mins = ms / MIN;
  if (mins < 60) return `${Math.round(mins)}m`;
  const hours = mins / 60;
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = ms / DAY;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${(Math.round((days / 30) * 10) / 10).toString()}mo`;
  return `${(Math.round((days / 365) * 10) / 10).toString()}y`;
}

/** Labels for the four answer buttons, as Anki shows above them. */
export function previewLabels(card: SchedCard, opts: SchedOptions, now: Date): Record<Rating, string> {
  const out = {} as Record<Rating, string>;
  ([1, 2, 3, 4] as Rating[]).forEach((r) => {
    const s = schedule(card, r, opts, now);
    const learning = s.state === 'learning' || s.state === 'relearning';
    const ms = learning ? new Date(s.due).getTime() - now.getTime() : s.interval_days * DAY;
    out[r] = formatDelay(ms);
  });
  return out;
}
