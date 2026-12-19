import React, { useMemo, useState } from 'react';
import { ArrowLeft, Pause, Play, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CardRow, DeckRow, deckAndChildren, deckPath } from '@/lib/studyQueue';
import { clozePlain } from '@/lib/cloze';
import { startOfDay } from '@/lib/scheduler';

interface Props {
  deckId: string | null;
  decks: DeckRow[];
  cards: CardRow[];
  onBack: () => void;
  onEdit: (card: CardRow) => void;
  onDeleteNote: (noteId: string) => void;
  onSuspend: (cardId: string, suspended: boolean) => void;
}

function stateLabel(c: CardRow): { text: string; cls: string } {
  if (c.suspended) return { text: 'Suspended', cls: 'bg-yellow-500/20 text-yellow-300' };
  if (c.state === 'new') return { text: 'New', cls: 'bg-sky-500/20 text-sky-300' };
  if (c.state === 'learning' || c.state === 'relearning') return { text: 'Learning', cls: 'bg-red-500/20 text-red-300' };
  const days = Math.round((new Date(c.due).getTime() - startOfDay(new Date()).getTime()) / 86_400_000);
  return { text: days <= 0 ? 'Due' : `Due in ${days}d`, cls: 'bg-emerald-500/20 text-emerald-300' };
}

const BrowseCards: React.FC<Props> = ({ deckId, decks, cards, onBack, onEdit, onDeleteNote, onSuspend }) => {
  const [query, setQuery] = useState('');
  const [toDelete, setToDelete] = useState<CardRow | null>(null);

  const rows = useMemo(() => {
    const ids = deckId ? new Set(deckAndChildren(decks, deckId)) : null;
    const q = query.trim().toLowerCase();
    return cards
      .filter((c) => !ids || ids.has(c.deck_id))
      .filter((c) => !q || `${c.front} ${c.back} ${c.extra} ${c.tags.join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.ord - b.ord);
  }, [cards, decks, deckId, query]);

  return (
    <div className="pb-28">
      <div className="flex items-center gap-2 mb-4">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight">Browse</h2>
          <p className="text-xs text-muted-foreground truncate">{deckId ? deckPath(decks, deckId) : 'All decks'} · {rows.length} cards</p>
        </div>
      </div>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search cards or tags" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {rows.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">No cards found.</p>
      ) : (
        <ul className="space-y-2">
          {rows.slice(0, 300).map((c) => {
            const s = stateLabel(c);
            const text = c.card_type === 'cloze' ? clozePlain(c.front) : c.front;
            return (
              <li key={c.id} className={`glass-dark rounded-2xl p-3 flex items-start gap-2 ${c.suspended ? 'opacity-60' : ''}`}>
                <button className="flex-1 min-w-0 text-left min-h-[48px]" onClick={() => onEdit(c)}>
                  <p className="text-sm font-medium line-clamp-2">{text}</p>
                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                    {c.card_type === 'cloze' ? `Cloze c${c.ord}` : c.back}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${s.cls}`}>{s.text}</span>
                    <span className="text-[11px] text-muted-foreground truncate">{deckPath(decks, c.deck_id)}</span>
                  </div>
                </button>
                <Button size="icon" variant="ghost" aria-label={c.suspended ? 'Unsuspend' : 'Suspend'} onClick={() => onSuspend(c.id, !c.suspended)}>
                  {c.suspended ? <Play /> : <Pause />}
                </Button>
                <Button size="icon" variant="ghost" aria-label="Delete note" onClick={() => setToDelete(c)}><Trash2 /></Button>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > 300 && <p className="text-center text-xs text-muted-foreground mt-3">Showing the newest 300. Use search to narrow down.</p>}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>This removes the note and all of its cards (every cloze of it). This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (toDelete) onDeleteNote(toDelete.note_id); setToDelete(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default BrowseCards;
