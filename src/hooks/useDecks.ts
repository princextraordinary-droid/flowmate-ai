import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useToast } from './use-toast';
import * as offlineDb from '@/lib/offlineDb';
import { processSyncQueue } from '@/lib/syncManager';
import { schedule, Rating, DEFAULT_OPTIONS } from '@/lib/scheduler';
import { clozeOrds } from '@/lib/cloze';
import { CardRow, DeckRow, LogRow, deckAndChildren, deckOptions } from '@/lib/studyQueue';

// Study tables are new, so they are not in the generated Supabase types yet.
// After running the migration you can regenerate the types and drop this cast.
const db = supabase as any;

type Store = 'decks' | 'cards' | 'reviewLogs';
const TABLE: Record<Store, string> = { decks: 'decks', cards: 'cards', reviewLogs: 'review_logs' };

/** Write locally first (works offline), then to Supabase, falling back to the sync queue. */
async function persist(store: Store, op: 'create' | 'update' | 'delete', record: any): Promise<void> {
  const table = TABLE[store];
  if (op === 'delete') await offlineDb.remove(store, record.id);
  else await offlineDb.put(store, record);

  if (!navigator.onLine) {
    await offlineDb.addToSyncQueue(op, table, record.id, record);
    return;
  }
  try {
    let result: { error: unknown };
    if (op === 'create') result = await db.from(table).insert(record);
    else if (op === 'update') result = await db.from(table).update(record).eq('id', record.id);
    else result = await db.from(table).delete().eq('id', record.id);
    if (result.error) throw result.error;
  } catch {
    await offlineDb.addToSyncQueue(op, table, record.id, record);
  }
}

export type CardType = 'basic' | 'cloze' | 'type';

export interface NoteInput {
  deckId: string;
  card_type: CardType;
  front: string;
  back: string;
  extra: string;
  hint: string;
  tags: string[];
}

const LOG_DAYS = 60;

export function useDecks() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [decks, setDecks] = useState<DeckRow[]>([]);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setDecks([]);
      setCards([]);
      setLogs([]);
      setLoading(false);
      return;
    }
    try {
      const [d, c, l] = await Promise.all([
        offlineDb.getAll<DeckRow>('decks', user.id),
        offlineDb.getAll<CardRow>('cards', user.id),
        offlineDb.getAll<LogRow>('reviewLogs', user.id),
      ]);
      setDecks(d);
      setCards(c);
      setLogs(l);
      setLoading(false);

      if (navigator.onLine) {
        await processSyncQueue(); // push offline changes before pulling
        const since = new Date(Date.now() - LOG_DAYS * 86_400_000).toISOString();
        const [dr, cr, lr] = await Promise.all([
          db.from('decks').select('*').eq('user_id', user.id).order('created_at'),
          db.from('cards').select('*').eq('user_id', user.id).order('created_at'),
          db.from('review_logs').select('*').eq('user_id', user.id).gte('reviewed_at', since),
        ]);
        if (dr.data) {
          for (const x of dr.data) await offlineDb.put('decks', x);
          setDecks(dr.data);
        }
        if (cr.data) {
          for (const x of cr.data) await offlineDb.put('cards', x);
          setCards(cr.data);
        }
        if (lr.data) {
          for (const x of lr.data) await offlineDb.put('reviewLogs', x);
          setLogs(lr.data);
        }
      }
    } catch (e) {
      console.error('Error loading study data:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  // ---------- decks ----------
  const createDeck = async (name: string, parentId: string | null = null): Promise<DeckRow | null> => {
    if (!user || !name.trim()) return null;
    const now = new Date().toISOString();
    const deck: DeckRow = {
      id: crypto.randomUUID(),
      user_id: user.id,
      parent_id: parentId,
      name: name.trim(),
      new_per_day: 20,
      reviews_per_day: 200,
      ...DEFAULT_OPTIONS,
      created_at: now,
      updated_at: now,
    };
    setDecks((prev) => [...prev, deck]);
    await persist('decks', 'create', deck);
    return deck;
  };

  const updateDeck = async (id: string, patch: Partial<DeckRow>): Promise<void> => {
    const deck = decks.find((d) => d.id === id);
    if (!deck) return;
    const next = { ...deck, ...patch, updated_at: new Date().toISOString() };
    setDecks((prev) => prev.map((d) => (d.id === id ? next : d)));
    await persist('decks', 'update', next);
  };

  const deleteDeck = async (id: string): Promise<void> => {
    const deck = decks.find((d) => d.id === id);
    if (!deck) return;
    const ids = new Set(deckAndChildren(decks, id));
    const doomedCards = cards.filter((c) => ids.has(c.deck_id));
    setDecks((prev) => prev.filter((d) => !ids.has(d.id)));
    setCards((prev) => prev.filter((c) => !ids.has(c.deck_id)));
    setLogs((prev) => prev.filter((l) => !ids.has(l.deck_id)));
    // Server cascades from the root deck; clean the local cache for everything under it.
    for (const c of doomedCards) await offlineDb.remove('cards', c.id);
    for (const d of decks) if (ids.has(d.id) && d.id !== id) await offlineDb.remove('decks', d.id);
    await persist('decks', 'delete', deck);
  };

  // ---------- notes / cards ----------
  const makeCard = (deck: DeckRow, noteId: string, ord: number, n: NoteInput): CardRow => {
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      user_id: deck.user_id,
      deck_id: deck.id,
      note_id: noteId,
      ord,
      card_type: n.card_type,
      front: n.front,
      back: n.card_type === 'cloze' ? '' : n.back,
      extra: n.extra,
      hint: n.hint,
      tags: n.tags,
      state: 'new',
      step: 0,
      due: now,
      interval_days: 0,
      ease: deck.starting_ease ?? DEFAULT_OPTIONS.starting_ease,
      reps: 0,
      lapses: 0,
      suspended: false,
      last_reviewed_at: null,
      created_at: now,
      updated_at: now,
    };
  };

  /** Returns how many cards were created (cloze notes create one card per cloze number). */
  const addNote = async (n: NoteInput): Promise<number> => {
    const deck = decks.find((d) => d.id === n.deckId);
    if (!user || !deck) return 0;
    const noteId = crypto.randomUUID();
    const ords = n.card_type === 'cloze' ? clozeOrds(n.front) : [0];
    if (ords.length === 0) {
      toast({ title: 'No cloze found', description: 'Select some text and tap “Cloze” first.', variant: 'destructive' });
      return 0;
    }
    const created = ords.map((o) => makeCard(deck, noteId, o, n));
    setCards((prev) => [...prev, ...created]);
    for (const c of created) await persist('cards', 'create', c);
    return created.length;
  };

  const updateNote = async (noteId: string, patch: NoteInput): Promise<void> => {
    const siblings = cards.filter((c) => c.note_id === noteId);
    const deck = decks.find((d) => d.id === patch.deckId);
    if (!siblings.length || !deck) return;
    const wantOrds = patch.card_type === 'cloze' ? clozeOrds(patch.front) : [0];
    if (wantOrds.length === 0) {
      toast({ title: 'No cloze found', description: 'A cloze note needs at least one {{c1::…}}.', variant: 'destructive' });
      return;
    }
    const now = new Date().toISOString();
    const keep: CardRow[] = [];
    for (const c of siblings) {
      if (wantOrds.includes(c.ord)) {
        const next: CardRow = {
          ...c,
          deck_id: deck.id,
          card_type: patch.card_type,
          front: patch.front,
          back: patch.card_type === 'cloze' ? '' : patch.back,
          extra: patch.extra,
          hint: patch.hint,
          tags: patch.tags,
          updated_at: now,
        };
        keep.push(next);
        await persist('cards', 'update', next);
      } else {
        await persist('cards', 'delete', c);
      }
    }
    const have = new Set(siblings.map((c) => c.ord));
    const added = wantOrds.filter((o) => !have.has(o)).map((o) => makeCard(deck, noteId, o, patch));
    for (const c of added) await persist('cards', 'create', c);
    setCards((prev) => [...prev.filter((c) => c.note_id !== noteId), ...keep, ...added]);
  };

  const deleteNote = async (noteId: string): Promise<void> => {
    const doomed = cards.filter((c) => c.note_id === noteId);
    setCards((prev) => prev.filter((c) => c.note_id !== noteId));
    for (const c of doomed) await persist('cards', 'delete', c);
  };

  const setSuspended = async (cardId: string, suspended: boolean): Promise<void> => {
    const card = cards.find((c) => c.id === cardId);
    if (!card) return;
    const next = { ...card, suspended, updated_at: new Date().toISOString() };
    setCards((prev) => prev.map((c) => (c.id === cardId ? next : c)));
    await persist('cards', 'update', next);
  };

  // ---------- reviewing ----------
  const answerCard = async (card: CardRow, rating: Rating, timeMs: number): Promise<void> => {
    const deck = decks.find((d) => d.id === card.deck_id);
    if (!deck || !user) return;
    const now = new Date();
    const result = schedule(card, rating, deckOptions(deck), now);
    const next: CardRow = { ...card, ...result, last_reviewed_at: now.toISOString(), updated_at: now.toISOString() };
    const log: LogRow = {
      id: crypto.randomUUID(),
      user_id: user.id,
      card_id: card.id,
      deck_id: card.deck_id,
      rating,
      state_before: card.state,
      interval_before: card.interval_days,
      interval_after: next.interval_days,
      time_ms: Math.max(0, Math.round(timeMs)),
      reviewed_at: now.toISOString(),
    };
    setCards((prev) => prev.map((c) => (c.id === card.id ? next : c)));
    setLogs((prev) => [...prev, log]);
    await persist('cards', 'update', next);
    await persist('reviewLogs', 'create', log);
  };

  return {
    decks, cards, logs, loading,
    createDeck, updateDeck, deleteDeck,
    addNote, updateNote, deleteNote, setSuspended,
    answerCard, reload: load,
  };
}
