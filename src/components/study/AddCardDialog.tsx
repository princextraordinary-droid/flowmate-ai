import React, { useEffect, useRef, useState } from 'react';
import { Highlighter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { CardType, NoteInput } from '@/hooks/useDecks';
import { CardRow, DeckRow, deckPath } from '@/lib/studyQueue';
import { wrapCloze } from '@/lib/cloze';

interface Props {
  decks: DeckRow[];
  defaultDeckId: string | null;
  editing: CardRow | null; // a card of the note being edited
  onAdd: (n: NoteInput) => Promise<number>;
  onUpdate: (noteId: string, n: NoteInput) => Promise<void>;
  onClose: () => void;
}

const TYPES: { id: CardType; label: string }[] = [
  { id: 'basic', label: 'Basic' },
  { id: 'cloze', label: 'Cloze' },
  { id: 'type', label: 'Type answer' },
];

const AddCardDialog: React.FC<Props> = ({ decks, defaultDeckId, editing, onAdd, onUpdate, onClose }) => {
  const { toast } = useToast();
  const [deckId, setDeckId] = useState(editing?.deck_id ?? defaultDeckId ?? decks[0]?.id ?? '');
  const [type, setType] = useState<CardType>(editing?.card_type ?? 'basic');
  const [front, setFront] = useState(editing?.front ?? '');
  const [back, setBack] = useState(editing?.back ?? '');
  const [extra, setExtra] = useState(editing?.extra ?? '');
  const [hint, setHint] = useState(editing?.hint ?? '');
  const [tags, setTags] = useState((editing?.tags ?? []).join(' '));
  const frontRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!deckId && decks[0]) setDeckId(decks[0].id);
  }, [decks, deckId]);

  const build = (): NoteInput => ({
    deckId,
    card_type: type,
    front: front.trim(),
    back: back.trim(),
    extra: extra.trim(),
    hint: hint.trim(),
    tags: tags.split(/[\s,]+/).filter(Boolean),
  });
  const valid = deckId && front.trim() && (type === 'cloze' || back.trim());

  const addCloze = () => {
    const el = frontRef.current;
    const start = el?.selectionStart ?? front.length;
    const end = el?.selectionEnd ?? front.length;
    const r = wrapCloze(front, start, end);
    setFront(r.text);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(r.cursor, r.cursor);
    });
  };

  const save = async () => {
    if (!valid) return;
    if (editing) {
      await onUpdate(editing.note_id, build());
      onClose();
      return;
    }
    const n = await onAdd(build());
    if (n > 0) {
      toast({ title: n === 1 ? 'Card added' : `${n} cards added` });
      setFront('');
      setBack('');
      setExtra('');
      setHint('');
      frontRef.current?.focus();
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit card' : 'Add card'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex gap-2">
            {TYPES.map((t) => (
              <button
                key={t.id}
                onClick={() => setType(t.id)}
                className={`flex-1 rounded-full px-3 py-2 text-sm min-h-[40px] border ${type === t.id ? 'bg-primary text-primary-foreground border-primary' : 'border-border'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <Label className="text-sm">Deck</Label>
            <select value={deckId} onChange={(e) => setDeckId(e.target.value)} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
              {decks.map((d) => (
                <option key={d.id} value={d.id}>{deckPath(decks, d.id)}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-sm">{type === 'cloze' ? 'Text' : 'Front'}</Label>
              {type === 'cloze' && (
                <Button type="button" size="sm" variant="secondary" onClick={addCloze}>
                  <Highlighter /> Cloze
                </Button>
              )}
            </div>
            <Textarea ref={frontRef} rows={type === 'cloze' ? 4 : 3} value={front} onChange={(e) => setFront(e.target.value)}
              placeholder={type === 'cloze' ? 'Select a word, then tap Cloze → {{c1::word}}' : 'Question'} />
          </div>

          {type !== 'cloze' && (
            <div className="space-y-1">
              <Label className="text-sm">Back{type === 'type' ? ' (the answer you type)' : ''}</Label>
              <Textarea rows={3} value={back} onChange={(e) => setBack(e.target.value)} placeholder={type === 'type' ? 'Short exact answer' : 'Answer'} />
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-sm">Extra (shown with the answer)</Label>
            <Textarea rows={2} value={extra} onChange={(e) => setExtra(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-sm">Hint</Label>
            <Input value={hint} onChange={(e) => setHint(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-sm">Tags</Label>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="space separated" />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>{editing ? 'Cancel' : 'Close'}</Button>
          <Button onClick={save} disabled={!valid}>{editing ? 'Save' : 'Add'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AddCardDialog;
