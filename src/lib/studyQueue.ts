import { CardState, DEFAULT_OPTIONS, SchedOptions, endOfDay, startOfDay } from './scheduler';

export interface DeckRow extends SchedOptions {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  new_per_day: number;
  reviews_per_day: number;
  created_at: string;
  updated_at: string;
}

export interface CardRow {
  id: string;
  user_id: string;
  deck_id: string;
  note_id: string;
  ord: number;
  card_type: 'basic' | 'cloze' | 'type';
  front: string;
  back: string;
  extra: string;
  hint: string;
  tags: string[];
  state: CardState;
  step: number;
  due: string;
  interval_days: number;
  ease: number;
  reps: number;
  lapses: number;
  suspended: boolean;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LogRow {
  id: string;
  user_id: string;
  card_id: string;
  deck_id: string;
  rating: number;
  state_before: CardState;
  interval_before: number;
  interval_after: number;
  time_ms: number;
  reviewed_at: string;
}

export interface StudyExtra {
  newExtra?: number;
  reviewExtra?: number;
  aheadDays?: number; // review ahead
  forgottenDays?: number; // review cards failed in the last N days
}

export const LEARN_AHEAD_MS = 20 * 60_000;

export function deckOptions(d: DeckRow): SchedOptions {
  return {
    learning_steps: d.learning_steps ?? DEFAULT_OPTIONS.learning_steps,
    relearning_steps: d.relearning_steps ?? DEFAULT_OPTIONS.relearning_steps,
    graduating_interval: d.graduating_interval ?? DEFAULT_OPTIONS.graduating_interval,
    easy_interval: d.easy_interval ?? DEFAULT_OPTIONS.easy_interval,
    starting_ease: d.starting_ease ?? DEFAULT_OPTIONS.starting_ease,
  };
}

/** The deck and all of its sub-decks. */
export function deckAndChildren(decks: DeckRow[], id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) {
    for (const d of decks) if (d.parent_id === out[i]) out.push(d.id);
  }
  return out;
}

export function deckPath(decks: DeckRow[], id: string): string {
  const parts: string[] = [];
  let cur = decks.find((d) => d.id === id);
  let guard = 0;
  while (cur && guard++ < 20) {
    parts.unshift(cur.name);
    cur = cur.parent_id ? decks.find((d) => d.id === cur!.parent_id) : undefined;
  }
  return parts.join('::');
}

export interface Counts {
  new: number;
  learning: number;
  review: number;
}

export interface Queue extends Counts {
  /** presentation order: due learning, reviews, new, then learn-ahead */
  cards: CardRow[];
}

export function buildQueue(
  deckId: string,
  decks: DeckRow[],
  cards: CardRow[],
  logs: LogRow[],
  now: Date,
  extra: StudyExtra = {},
): Queue {
  const deck = decks.find((d) => d.id === deckId);
  if (!deck) return { new: 0, learning: 0, review: 0, cards: [] };
  const ids = new Set(deckAndChildren(decks, deckId));
  const dayStart = startOfDay(now).getTime();
  const todayEnd = endOfDay(now).getTime();
  const nowMs = now.getTime();

  const todays = logs.filter((l) => ids.has(l.deck_id) && new Date(l.reviewed_at).getTime() >= dayStart);
  const newDone = new Set(todays.filter((l) => l.state_before === 'new').map((l) => l.card_id)).size;
  const reviewsDone = todays.filter((l) => l.state_before === 'review').length;
  const newLeft = Math.max(0, deck.new_per_day + (extra.newExtra ?? 0) - newDone);
  const reviewLeft = Math.max(0, deck.reviews_per_day + (extra.reviewExtra ?? 0) - reviewsDone);

  const mine = cards.filter((c) => ids.has(c.deck_id) && !c.suspended);
  const reviewHorizon = todayEnd + (extra.aheadDays ?? 0) * 86_400_000;

  const learning = mine
    .filter((c) => (c.state === 'learning' || c.state === 'relearning') && new Date(c.due).getTime() <= nowMs + LEARN_AHEAD_MS)
    .sort((a, b) => a.due.localeCompare(b.due));

  let reviews = mine
    .filter((c) => c.state === 'review' && new Date(c.due).getTime() <= reviewHorizon)
    .sort((a, b) => a.due.localeCompare(b.due));

  if (extra.forgottenDays) {
    const since = nowMs - extra.forgottenDays * 86_400_000;
    const failed = new Set(logs.filter((l) => l.rating === 1 && new Date(l.reviewed_at).getTime() >= since).map((l) => l.card_id));
    const have = new Set(reviews.map((c) => c.id));
    reviews = reviews.concat(mine.filter((c) => c.state === 'review' && failed.has(c.id) && !have.has(c.id)));
  }
  reviews = reviews.slice(0, reviewLeft);

  const fresh = mine
    .filter((c) => c.state === 'new')
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.ord - b.ord)
    .slice(0, newLeft);

  const dueNow = learning.filter((c) => new Date(c.due).getTime() <= nowMs);
  const ahead = learning.filter((c) => new Date(c.due).getTime() > nowMs);
  return {
    new: fresh.length,
    learning: learning.length,
    review: reviews.length,
    cards: [...dueNow, ...reviews, ...fresh, ...ahead],
  };
}

export function deckCounts(deckId: string, decks: DeckRow[], cards: CardRow[], logs: LogRow[], now: Date): Counts {
  const q = buildQueue(deckId, decks, cards, logs, now);
  return { new: q.new, learning: q.learning, review: q.review };
}
