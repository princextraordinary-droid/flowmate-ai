import React, { useEffect, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { DEFAULT_OPTIONS, parseSteps } from '@/lib/scheduler';
import { CardRow, DeckRow, StudyExtra, deckAndChildren, deckPath } from '@/lib/studyQueue';
import { escapeHtml } from '@/lib/cloze';

/* ---------- Name dialog (new deck / rename / subdeck) ---------- */
export const NameDialog: React.FC<{
  open: boolean;
  title: string;
  description?: string;
  initial?: string;
  confirmLabel: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}> = ({ open, title, description, initial = '', confirmLabel, onSubmit, onClose }) => {
  const [name, setName] = useState(initial);
  useEffect(() => {
    if (open) setName(initial);
  }, [open, initial]);
  const submit = () => {
    if (name.trim()) onSubmit(name.trim());
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="Deck name" />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!name.trim()}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/* ---------- Deck options ---------- */
export const DeckOptionsDialog: React.FC<{
  deck: DeckRow | null;
  onSave: (id: string, patch: Partial<DeckRow>) => void;
  onClose: () => void;
}> = ({ deck, onSave, onClose }) => {
  const [f, setF] = useState({
    new_per_day: '20', reviews_per_day: '200', learning_steps: '1 10', relearning_steps: '10',
    graduating_interval: '1', easy_interval: '4', starting_ease: '250',
  });
  const [error, setError] = useState('');
  useEffect(() => {
    if (!deck) return;
    setError('');
    setF({
      new_per_day: String(deck.new_per_day),
      reviews_per_day: String(deck.reviews_per_day),
      learning_steps: deck.learning_steps,
      relearning_steps: deck.relearning_steps,
      graduating_interval: String(deck.graduating_interval),
      easy_interval: String(deck.easy_interval),
      starting_ease: String(Math.round(deck.starting_ease / 10)),
    });
  }, [deck]);
  if (!deck) return null;

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = () => {
    const nums = {
      new_per_day: parseInt(f.new_per_day, 10),
      reviews_per_day: parseInt(f.reviews_per_day, 10),
      graduating_interval: parseInt(f.graduating_interval, 10),
      easy_interval: parseInt(f.easy_interval, 10),
      starting_ease: Math.round(parseFloat(f.starting_ease) * 10),
    };
    if (Object.values(nums).some((n) => !Number.isFinite(n) || n < 0)) return setError('Numbers must be 0 or more.');
    if (nums.starting_ease < 1300) return setError('Starting ease must be at least 130%.');
    if (parseSteps(f.learning_steps).length === 0) return setError('Learning steps need at least one step, e.g. “1 10”.');
    if (f.relearning_steps.trim() && parseSteps(f.relearning_steps).length === 0) return setError('Relearning steps look invalid, e.g. “10”.');
    onSave(deck.id, { ...nums, learning_steps: f.learning_steps.trim(), relearning_steps: f.relearning_steps.trim() });
    onClose();
  };
  const reset = () =>
    setF({
      new_per_day: '20', reviews_per_day: '200',
      learning_steps: DEFAULT_OPTIONS.learning_steps, relearning_steps: DEFAULT_OPTIONS.relearning_steps,
      graduating_interval: String(DEFAULT_OPTIONS.graduating_interval), easy_interval: String(DEFAULT_OPTIONS.easy_interval),
      starting_ease: String(DEFAULT_OPTIONS.starting_ease / 10),
    });

  const Row = ({ label, k, hint, type = 'number' }: { label: string; k: keyof typeof f; hint?: string; type?: string }) => (
    <div className="space-y-1">
      <Label className="text-sm">{label}</Label>
      <Input type={type} inputMode={type === 'number' ? 'decimal' : undefined} value={f[k]} onChange={set(k)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Options: {deck.name}</DialogTitle>
          <DialogDescription>Applies to this deck and uses the same ideas as Anki’s deck options.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-xs font-semibold text-primary">Daily limits</p>
          <Row label="New cards/day" k="new_per_day" />
          <Row label="Maximum reviews/day" k="reviews_per_day" />
          <p className="text-xs font-semibold text-primary pt-2">New cards</p>
          <Row label="Learning steps" k="learning_steps" type="text" hint="Minutes, space separated. Add h or d for hours/days, e.g. “1 10” or “15m 1d”." />
          <Row label="Graduating interval (days)" k="graduating_interval" />
          <Row label="Easy interval (days)" k="easy_interval" />
          <Row label="Starting ease (%)" k="starting_ease" />
          <p className="text-xs font-semibold text-primary pt-2">Lapses</p>
          <Row label="Relearning steps" k="relearning_steps" type="text" hint="Used when you press Again on a review card. Leave empty to skip." />
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={reset}>Defaults</Button>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/* ---------- Custom study ---------- */
type CustomKind = 'new' | 'review' | 'ahead' | 'forgotten';
export const CustomStudyDialog: React.FC<{
  deck: DeckRow | null;
  onStart: (deckId: string, extra: StudyExtra) => void;
  onClose: () => void;
}> = ({ deck, onStart, onClose }) => {
  const [kind, setKind] = useState<CustomKind>('new');
  const [n, setN] = useState('10');
  if (!deck) return null;
  const options: { id: CustomKind; label: string; unit: string }[] = [
    { id: 'new', label: 'Increase today’s new card limit', unit: 'cards' },
    { id: 'review', label: 'Increase today’s review limit', unit: 'cards' },
    { id: 'ahead', label: 'Review ahead', unit: 'days' },
    { id: 'forgotten', label: 'Review forgotten cards', unit: 'days back' },
  ];
  const start = () => {
    const v = Math.max(1, parseInt(n, 10) || 1);
    const extra: StudyExtra =
      kind === 'new' ? { newExtra: v } : kind === 'review' ? { reviewExtra: v } : kind === 'ahead' ? { aheadDays: v } : { forgottenDays: v };
    onStart(deck.id, extra);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Custom study</DialogTitle>
          <DialogDescription>{deck.name}. Applies to this study session.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {options.map((o) => (
            <button
              key={o.id}
              onClick={() => setKind(o.id)}
              className={`w-full text-left rounded-xl border px-3 py-3 text-sm min-h-[48px] ${kind === o.id ? 'border-primary bg-primary/10' : 'border-border'}`}
            >
              {o.label}
            </button>
          ))}
          <div className="flex items-center gap-2 pt-2">
            <Input type="number" inputMode="numeric" min={1} value={n} onChange={(e) => setN(e.target.value)} className="w-24" />
            <span className="text-sm text-muted-foreground">{options.find((o) => o.id === kind)?.unit}</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={start}>Start</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/* ---------- Export (Anki-importable text) ---------- */
const stripTabs = (s: string) => s.replace(/\t/g, ' ');
const htmlField = (s: string) => escapeHtml(stripTabs(s)).replace(/\r?\n/g, '<br>');

function buildExports(deck: DeckRow, decks: DeckRow[], cards: CardRow[]) {
  const ids = new Set(deckAndChildren(decks, deck.id));
  const seen = new Set<string>();
  const notes: CardRow[] = [];
  for (const c of cards.filter((x) => ids.has(x.deck_id)).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.ord - b.ord)) {
    if (seen.has(c.note_id)) continue;
    seen.add(c.note_id);
    notes.push(c);
  }
  const path = deckPath(decks, deck.id);
  const head = (notetype: string, tagsCol: number) =>
    `#separator:tab\n#html:true\n#notetype:${notetype}\n#deck:${path}\n#tags column:${tagsCol}\n`;
  const withExtra = (n: CardRow) => htmlField(n.back) + (n.extra ? '<br><br>' + htmlField(n.extra) : '');
  const tags = (n: CardRow) => n.tags.join(' ');

  const basic = notes.filter((n) => n.card_type === 'basic');
  const typed = notes.filter((n) => n.card_type === 'type');
  const cloze = notes.filter((n) => n.card_type === 'cloze');
  return [
    { label: 'Basic', file: 'basic', count: basic.length, text: head('Basic', 3) + basic.map((n) => [htmlField(n.front), withExtra(n), tags(n)].join('\t')).join('\n') },
    { label: 'Type-in', file: 'type-in', count: typed.length, text: head('Basic (type in the answer)', 3) + typed.map((n) => [htmlField(n.front), withExtra(n), tags(n)].join('\t')).join('\n') },
    { label: 'Cloze', file: 'cloze', count: cloze.length, text: head('Cloze', 3) + cloze.map((n) => [htmlField(n.front), htmlField(n.extra), tags(n)].join('\t')).join('\n') },
  ].filter((g) => g.count > 0);
}

export const ExportDialog: React.FC<{ deck: DeckRow | null; decks: DeckRow[]; cards: CardRow[]; onClose: () => void }> = ({ deck, decks, cards, onClose }) => {
  const { toast } = useToast();
  if (!deck) return null;
  const groups = buildExports(deck, decks, cards);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: 'Copied', description: 'Paste into a .txt file, then File > Import in Anki.' });
    } catch {
      toast({ title: 'Could not copy', variant: 'destructive' });
    }
  };
  const download = (text: string, name: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deck.name.replace(/[^\w-]+/g, '_')}_${name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Export {deck.name}</DialogTitle>
          <DialogDescription>Text files that Anki can import (File &gt; Import). One file per note type. Includes sub-decks. Scheduling is not exported.</DialogDescription>
        </DialogHeader>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">This deck has no cards yet.</p>
        ) : (
          <div className="space-y-2">
            {groups.map((g) => (
              <div key={g.file} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                <span className="text-sm">{g.label} <span className="text-muted-foreground">({g.count} notes)</span></span>
                <span className="flex gap-1">
                  <Button size="icon" variant="ghost" aria-label={`Copy ${g.label}`} onClick={() => copy(g.text)}><Copy /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Download ${g.label}`} onClick={() => download(g.text, g.file)}><Download /></Button>
                </span>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">On Android, if Download does nothing, use Copy.</p>
          </div>
        )}
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
