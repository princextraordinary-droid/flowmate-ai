import React, { useMemo, useState } from 'react';
import {
  ChevronDown, ChevronRight, Download, FolderPlus, Loader2, Pencil, Plus, Search, Settings2, Swords, Trash2, Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useDecks } from '@/hooks/useDecks';
import { useLongPress } from '@/hooks/useLongPress';
import { Counts, DeckRow, StudyExtra, buildQueue, deckAndChildren, deckCounts } from '@/lib/studyQueue';
import { CardRow } from '@/lib/studyQueue';
import ReviewScreen from './ReviewScreen';
import BrowseCards from './BrowseCards';
import AddCardDialog from './AddCardDialog';
import { CustomStudyDialog, DeckOptionsDialog, ExportDialog, NameDialog } from './DeckDialogs';
import QuizHub from '@/components/quiz/QuizHub';

type Screen =
  | { kind: 'decks' }
  | { kind: 'review'; deckId: string; extra: StudyExtra }
  | { kind: 'browse'; deckId: string | null };

type Dialog =
  | null
  | { kind: 'new-deck' }
  | { kind: 'rename'; deckId: string }
  | { kind: 'subdeck'; deckId: string }
  | { kind: 'options'; deckId: string }
  | { kind: 'custom'; deckId: string }
  | { kind: 'export'; deckId: string }
  | { kind: 'delete'; deckId: string }
  | { kind: 'add'; deckId: string | null; editing: CardRow | null };

const Num: React.FC<{ n: number; cls: string }> = ({ n, cls }) => (
  <span className={`w-10 text-right tabular-nums text-sm font-semibold ${n === 0 ? 'text-muted-foreground/40' : cls}`}>{n}</span>
);

interface RowProps {
  deck: DeckRow;
  depth: number;
  counts: Counts;
  hasChildren: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onMenu: () => void;
}

const DeckRowView: React.FC<RowProps> = ({ deck, depth, counts, hasChildren, collapsed, onToggle, onOpen, onMenu }) => {
  const press = useLongPress(onMenu, onOpen);
  return (
    <div
      {...press}
      role="button"
      tabIndex={0}
      aria-label={`${deck.name}. Tap to study, hold for options`}
      className="glass-dark rounded-2xl flex items-center gap-1 pr-3 min-h-[56px] select-none active:bg-secondary/40 touch-pan-y"
      style={{ marginLeft: depth * 16 }}
    >
      <button
        className="w-10 h-12 flex items-center justify-center text-muted-foreground"
        aria-label={collapsed ? 'Expand' : 'Collapse'}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); if (hasChildren) onToggle(); }}
      >
        {hasChildren ? (collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />) : <span className="w-4" />}
      </button>
      <span className="flex-1 min-w-0 truncate font-medium">{deck.name}</span>
      <Num n={counts.new} cls="text-sky-400" />
      <Num n={counts.learning} cls="text-red-400" />
      <Num n={counts.review} cls="text-emerald-400" />
    </div>
  );
};

const StudyView: React.FC = () => {
  const { toast } = useToast();
  const d = useDecks();
  const [screen, setScreen] = useState<Screen>({ kind: 'decks' });
  const [quiz, setQuiz] = useState<{ deckId: string | null } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [menuDeckId, setMenuDeckId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const deckById = (id: string | null | undefined) => d.decks.find((x) => x.id === id) ?? null;
  const now = new Date();

  const tree = useMemo(() => {
    const out: { deck: DeckRow; depth: number }[] = [];
    const walk = (parent: string | null, depth: number) => {
      d.decks
        .filter((x) => x.parent_id === parent)
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((x) => {
          out.push({ deck: x, depth });
          if (!collapsed.has(x.id)) walk(x.id, depth + 1);
        });
    };
    walk(null, 0);
    return out;
  }, [d.decks, collapsed]);

  const totalDue = useMemo(() => {
    const roots = d.decks.filter((x) => !x.parent_id);
    return roots.reduce((sum, r) => {
      const c = deckCounts(r.id, d.decks, d.cards, d.logs, new Date());
      return sum + c.new + c.learning + c.review;
    }, 0);
  }, [d.decks, d.cards, d.logs]);

  const open = (deckId: string) => {
    const q = buildQueue(deckId, d.decks, d.cards, d.logs, new Date());
    if (q.cards.length === 0 && !d.cards.some((c) => deckAndChildren(d.decks, deckId).includes(c.deck_id))) {
      toast({ title: 'This deck is empty', description: 'Hold the deck and choose “Add card”.' });
    }
    setScreen({ kind: 'review', deckId, extra: {} });
  };

  if (d.loading) {
    return (
      <div className="flex justify-center py-24"><Loader2 className="animate-spin text-muted-foreground" /></div>
    );
  }

  // ----- dialogs shared by every screen -----
  const dlgDeck = dialog && 'deckId' in dialog ? deckById(dialog.deckId) : null;
  const dialogs = (
    <>
      <NameDialog open={dialog?.kind === 'new-deck'} title="New deck" confirmLabel="Create" initial=""
        onSubmit={async (name) => { await d.createDeck(name); setDialog(null); }} onClose={() => setDialog(null)} />
      <NameDialog open={dialog?.kind === 'subdeck'} title="Create subdeck" description={dlgDeck ? `Inside “${dlgDeck.name}”` : undefined} confirmLabel="Create" initial=""
        onSubmit={async (name) => { if (dlgDeck) await d.createDeck(name, dlgDeck.id); setDialog(null); }} onClose={() => setDialog(null)} />
      <NameDialog open={dialog?.kind === 'rename'} title="Rename deck" confirmLabel="Rename" initial={dlgDeck?.name ?? ''}
        onSubmit={async (name) => { if (dlgDeck) await d.updateDeck(dlgDeck.id, { name }); setDialog(null); }} onClose={() => setDialog(null)} />
      {dialog?.kind === 'options' && <DeckOptionsDialog deck={dlgDeck} onSave={(id, patch) => d.updateDeck(id, patch)} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'custom' && (
        <CustomStudyDialog deck={dlgDeck} onStart={(id, extra) => setScreen({ kind: 'review', deckId: id, extra })} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'export' && <ExportDialog deck={dlgDeck} decks={d.decks} cards={d.cards} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'add' && (
        d.decks.length === 0 ? null : (
          <AddCardDialog decks={d.decks} defaultDeckId={dialog.deckId} editing={dialog.editing}
            onAdd={d.addNote} onUpdate={d.updateNote} onClose={() => setDialog(null)} />
        )
      )}
      <AlertDialog open={dialog?.kind === 'delete'} onOpenChange={(o) => !o && setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{dlgDeck?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>This deletes the deck, its subdecks and every card in them. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={async () => { if (dlgDeck) await d.deleteDeck(dlgDeck.id); setDialog(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  if (quiz !== null) {
    return <QuizHub initialDeckId={quiz.deckId} onClose={() => setQuiz(null)} />;
  }

  // ----- screens -----
  if (screen.kind === 'review') {
    const deck = deckById(screen.deckId);
    if (!deck) {
      // The deck was deleted while studying: fall back to the deck list on the next tick.
      setTimeout(() => setScreen({ kind: 'decks' }), 0);
      return null;
    }
    return (
      <>
        <ReviewScreen deck={deck} decks={d.decks} cards={d.cards} logs={d.logs} extra={screen.extra}
          onAnswer={d.answerCard} onBack={() => setScreen({ kind: 'decks' })}
          onAdd={() => setDialog({ kind: 'add', deckId: deck.id, editing: null })}
          onCustom={() => setDialog({ kind: 'custom', deckId: deck.id })} />
        {dialogs}
      </>
    );
  }

  if (screen.kind === 'browse') {
    return (
      <>
        <BrowseCards deckId={screen.deckId} decks={d.decks} cards={d.cards} onBack={() => setScreen({ kind: 'decks' })}
          onEdit={(c) => setDialog({ kind: 'add', deckId: c.deck_id, editing: c })}
          onDeleteNote={d.deleteNote} onSuspend={d.setSuspended} />
        {dialogs}
      </>
    );
  }

  const menuDeck = deckById(menuDeckId);
  // Let the bottom sheet finish closing before opening a dialog (avoids stacked-modal glitches).
  const act = (fn: () => void) => () => { setMenuDeckId(null); setTimeout(fn, 180); };
  const menuItems = menuDeck
    ? [
        { icon: Plus, label: 'Add card', run: act(() => setDialog({ kind: 'add', deckId: menuDeck.id, editing: null })) },
        { icon: Search, label: 'Browse cards', run: act(() => setScreen({ kind: 'browse', deckId: menuDeck.id })) },
        { icon: Pencil, label: 'Rename deck', run: act(() => setDialog({ kind: 'rename', deckId: menuDeck.id })) },
        { icon: FolderPlus, label: 'Create subdeck', run: act(() => setDialog({ kind: 'subdeck', deckId: menuDeck.id })) },
        { icon: Zap, label: 'Custom study', run: act(() => setDialog({ kind: 'custom', deckId: menuDeck.id })) },
        { icon: Swords, label: 'Quiz (host or join)', run: act(() => setQuiz({ deckId: menuDeck.id })) },
        { icon: Download, label: 'Export deck', run: act(() => setDialog({ kind: 'export', deckId: menuDeck.id })) },
        { icon: Settings2, label: 'Options', run: act(() => setDialog({ kind: 'options', deckId: menuDeck.id })) },
        { icon: Trash2, label: 'Delete deck', run: act(() => setDialog({ kind: 'delete', deckId: menuDeck.id })), danger: true },
      ]
    : [];

  return (
    <div className="pb-32">
      <div className="flex items-end justify-between mb-5">
        <div>
          <h2 className="text-2xl font-black tracking-tight">Study</h2>
          <p className="text-sm text-muted-foreground">{totalDue > 0 ? `${totalDue} cards to study today` : 'Nothing due right now'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setScreen({ kind: 'browse', deckId: null })}><Search /> Browse</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuiz({ deckId: null })}><Swords /> Quiz</Button>
          <Button size="sm" onClick={() => setDialog({ kind: 'new-deck' })}><Plus /> Deck</Button>
        </div>
      </div>

      {d.decks.length === 0 ? (
        <div className="glass-dark rounded-3xl p-8 text-center space-y-3">
          <p className="font-semibold">No decks yet</p>
          <p className="text-sm text-muted-foreground">Create a deck, then hold it to add cards, browse, or change options.</p>
          <Button onClick={() => setDialog({ kind: 'new-deck' })}><Plus /> Create deck</Button>
        </div>
      ) : (
        <>
          <div className="flex justify-end gap-0 pr-3 mb-1 text-[11px] font-semibold">
            <span className="w-10 text-right text-sky-400">New</span>
            <span className="w-10 text-right text-red-400">Learn</span>
            <span className="w-10 text-right text-emerald-400">Due</span>
          </div>
          <div className="space-y-2">
            {tree.map(({ deck, depth }) => (
              <DeckRowView
                key={deck.id}
                deck={deck}
                depth={depth}
                counts={deckCounts(deck.id, d.decks, d.cards, d.logs, now)}
                hasChildren={d.decks.some((x) => x.parent_id === deck.id)}
                collapsed={collapsed.has(deck.id)}
                onToggle={() => setCollapsed((prev) => { const n = new Set(prev); n.has(deck.id) ? n.delete(deck.id) : n.add(deck.id); return n; })}
                onOpen={() => open(deck.id)}
                onMenu={() => setMenuDeckId(deck.id)}
              />
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground mt-4">Tap a deck to study. Hold it for more options.</p>
        </>
      )}

      <Sheet open={!!menuDeck} onOpenChange={(o) => !o && setMenuDeckId(null)}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[85vh] overflow-y-auto">
          <SheetHeader className="text-left">
            <SheetTitle>{menuDeck?.name}</SheetTitle>
            <SheetDescription>Deck options</SheetDescription>
          </SheetHeader>
          <ul className="mt-3">
            {menuItems.map((m) => (
              <li key={m.label}>
                <button onClick={m.run} className={`w-full flex items-center gap-3 px-2 py-3 min-h-[52px] rounded-xl text-left hover:bg-secondary/40 ${m.danger ? 'text-destructive' : ''}`}>
                  <m.icon size={20} />
                  <span className="text-base">{m.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>

      {dialogs}
    </div>
  );
};

export default StudyView;
