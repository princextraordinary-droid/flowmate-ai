import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { SavedQuiz } from '@/hooks/useQuizzes';
import { CardRow, DeckRow, deckAndChildren, deckPath } from '@/lib/studyQueue';
import { QuizQuestion, TIME_CHOICES, blankQuestion, cleanQuestions, questionsFromCards } from '@/lib/quizBuilder';
import { OPTION_STYLES } from './quizUi';

interface Props {
  initial: { id?: string; title: string; questions: QuizQuestion[] };
  decks: DeckRow[];
  cards: CardRow[];
  onSave: (q: { id?: string; title: string; questions: QuizQuestion[] }) => Promise<SavedQuiz | null>;
  onHost: (q: SavedQuiz) => void;
  onBack: () => void;
}

const QuizCreator: React.FC<Props> = ({ initial, decks, cards, onSave, onHost, onBack }) => {
  const { toast } = useToast();
  const [id, setId] = useState(initial.id);
  const [title, setTitle] = useState(initial.title);
  const [questions, setQuestions] = useState<QuizQuestion[]>(initial.questions.length ? initial.questions : [blankQuestion()]);
  const [idx, setIdx] = useState(0);
  const [deckPick, setDeckPick] = useState(decks[0]?.id ?? '');
  const [deckCount, setDeckCount] = useState('10');
  const [busy, setBusy] = useState(false);

  const q = questions[Math.min(idx, questions.length - 1)];
  const patch = (p: Partial<QuizQuestion>) => setQuestions((prev) => prev.map((x, i) => (i === idx ? { ...x, ...p } : x)));
  const setOption = (i: number, v: string) => patch({ options: q.options.map((o, k) => (k === i ? v : o)) });

  const addQuestion = () => {
    setQuestions((prev) => [...prev, blankQuestion(q.seconds)]);
    setIdx(questions.length);
  };
  const duplicate = () => {
    setQuestions((prev) => [...prev.slice(0, idx + 1), { ...q, options: [...q.options] }, ...prev.slice(idx + 1)]);
    setIdx(idx + 1);
  };
  const remove = () => {
    if (questions.length === 1) {
      setQuestions([blankQuestion()]);
      return;
    }
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
    setIdx(Math.max(0, idx - 1));
  };
  const applyTimeToAll = () => {
    setQuestions((prev) => prev.map((x) => ({ ...x, seconds: q.seconds })));
    toast({ title: `${q.seconds}s applied to all questions` });
  };

  const addFromDeck = () => {
    if (!deckPick) return;
    const ids = new Set(deckAndChildren(decks, deckPick));
    const built = questionsFromCards(cards.filter((c) => ids.has(c.deck_id)), parseInt(deckCount, 10) || 10, q.seconds);
    if (built.length === 0) {
      toast({ title: 'Not enough cards', description: 'The deck needs at least 2 cards with different answers.', variant: 'destructive' });
      return;
    }
    const blankOnly = questions.length === 1 && !questions[0].text.trim() && questions[0].options.every((o) => !o.trim());
    setQuestions(blankOnly ? built : [...questions, ...built]);
    setIdx(blankOnly ? 0 : questions.length);
    toast({ title: `${built.length} questions added from the deck` });
  };

  const save = async (): Promise<SavedQuiz | null> => {
    const res = cleanQuestions(questions);
    if (res.error) {
      toast({ title: 'Fix this first', description: res.error, variant: 'destructive' });
      return null;
    }
    setBusy(true);
    const saved = await onSave({ id, title, questions: res.questions });
    setBusy(false);
    if (!saved) {
      toast({ title: 'Could not save', description: 'Check your connection and try again.', variant: 'destructive' });
      return null;
    }
    setId(saved.id);
    setQuestions(saved.questions);
    toast({ title: 'Quiz saved' });
    return saved;
  };

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 mb-4">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Quiz title" className="font-semibold" />
      </div>

      {/* Question strip */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {questions.map((x, i) => (
          <button key={i} onClick={() => setIdx(i)}
            className={`shrink-0 w-11 h-11 rounded-xl text-sm font-bold border ${i === idx ? 'bg-primary text-primary-foreground border-primary' : x.text.trim() ? 'border-border' : 'border-dashed border-border text-muted-foreground'}`}>
            {i + 1}
          </button>
        ))}
        <button onClick={addQuestion} aria-label="Add question" className="shrink-0 w-11 h-11 rounded-xl border border-dashed border-primary text-primary flex items-center justify-center"><Plus size={18} /></button>
      </div>

      {/* Editor */}
      <div className="glass-dark rounded-3xl p-4 space-y-4">
        <div className="space-y-1">
          <Label className="text-sm">Question {idx + 1}</Label>
          <Textarea rows={3} value={q.text} onChange={(e) => patch({ text: e.target.value })} placeholder="Start typing your question" className="text-base" />
        </div>

        <div className="space-y-2">
          <Label className="text-sm">Answers (tap the tick on the correct one)</Label>
          {q.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={`shrink-0 w-10 h-12 rounded-xl flex items-center justify-center font-black text-white ${OPTION_STYLES[i].bg}`}>{OPTION_STYLES[i].letter}</span>
              <Input value={o} onChange={(e) => setOption(i, e.target.value)} placeholder={i < 2 ? `Answer ${i + 1}` : `Answer ${i + 1} (optional)`} className="h-12" />
              <button onClick={() => patch({ correct: i })} aria-label={`Mark answer ${OPTION_STYLES[i].letter} correct`}
                className={`shrink-0 w-12 h-12 rounded-xl border flex items-center justify-center ${q.correct === i ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-border text-muted-foreground'}`}>
                <Check size={20} />
              </button>
            </div>
          ))}
        </div>

        {/* Properties */}
        <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-white/10">
          <div className="space-y-1">
            <Label className="text-sm">Time limit</Label>
            <select value={q.seconds} onChange={(e) => patch({ seconds: parseInt(e.target.value, 10) })} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              {TIME_CHOICES.map((s) => <option key={s} value={s}>{s} seconds</option>)}
            </select>
          </div>
          <Button variant="link" className="px-0" onClick={applyTimeToAll}>Apply to all questions</Button>
          <div className="flex-1" />
          <Button variant="outline" size="icon" aria-label="Duplicate question" onClick={duplicate}><Copy /></Button>
          <Button variant="outline" size="icon" aria-label="Delete question" onClick={remove}><Trash2 /></Button>
        </div>
      </div>

      {/* From a deck */}
      {decks.length > 0 && (
        <div className="glass-dark rounded-3xl p-4 mt-4 space-y-2">
          <Label className="text-sm">Add questions from a flashcard deck</Label>
          <div className="flex flex-wrap gap-2">
            <select value={deckPick} onChange={(e) => setDeckPick(e.target.value)} className="flex-1 min-w-[160px] h-10 rounded-md border border-input bg-background px-3 text-sm">
              {decks.map((d) => <option key={d.id} value={d.id}>{deckPath(decks, d.id)}</option>)}
            </select>
            <select value={deckCount} onChange={(e) => setDeckCount(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              {['5', '10', '20', '30'].map((n) => <option key={n} value={n}>{n} questions</option>)}
            </select>
            <Button variant="secondary" onClick={addFromDeck}>Add</Button>
          </div>
          <p className="text-xs text-muted-foreground">Wrong answers are picked from other cards in the deck.</p>
        </div>
      )}

      <div className="flex gap-2 mt-5">
        <Button variant="outline" className="flex-1" disabled={busy} onClick={save}>Save</Button>
        <Button className="flex-1" disabled={busy} onClick={async () => { const s = await save(); if (s) onHost(s); }}>Save and host</Button>
      </div>
    </div>
  );
};

export default QuizCreator;
