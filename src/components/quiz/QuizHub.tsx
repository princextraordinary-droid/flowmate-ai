import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Library, LogIn, Pencil, Plus, Swords, Trash2, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useDecks } from '@/hooks/useDecks';
import { SavedQuiz, useQuizzes } from '@/hooks/useQuizzes';
import { supabase } from '@/integrations/supabase/client';
import { QuizQuestion, RoomMode, questionsFromCards } from '@/lib/quizBuilder';
import { deckAndChildren, deckPath } from '@/lib/studyQueue';
import QuizCreator from './QuizCreator';
import HostScreen from './HostScreen';
import PlayScreen from './PlayScreen';

const db = supabase as any;
const NICK_KEY = 'flowmate_quiz_nickname';
const getNick = () => { try { return localStorage.getItem(NICK_KEY) ?? ''; } catch { return ''; } };
const saveNick = (n: string) => { try { localStorage.setItem(NICK_KEY, n); } catch { /* ignore */ } };

type View =
  | { kind: 'home' }
  | { kind: 'create'; id?: string; title: string; questions: QuizQuestion[] }
  | { kind: 'host'; roomId: string }
  | { kind: 'play'; roomId: string };

interface Props {
  /** Open straight into a new quiz built from this deck (used by the deck menu). */
  initialDeckId?: string | null;
  onClose: () => void;
}

const QuizHub: React.FC<Props> = ({ initialDeckId = null, onClose }) => {
  const { toast } = useToast();
  const d = useDecks();
  const qz = useQuizzes();
  const [view, setView] = useState<View>({ kind: 'home' });
  const [code, setCode] = useState('');
  const [nick, setNick] = useState(getNick());
  const [busy, setBusy] = useState(false);
  const [hostFor, setHostFor] = useState<SavedQuiz | null>(null);
  const [mode, setMode] = useState<RoomMode>('live');
  const [playToo, setPlayToo] = useState(true);
  const seeded = useRef(false);

  // Coming from a deck: start a new quiz from its cards.
  useEffect(() => {
    if (!initialDeckId || seeded.current || d.loading) return;
    seeded.current = true;
    const ids = new Set(deckAndChildren(d.decks, initialDeckId));
    const qs = questionsFromCards(d.cards.filter((c) => ids.has(c.deck_id)), 10);
    if (qs.length === 0) toast({ title: 'Not enough cards yet', description: 'A quiz needs at least 2 cards with different answers. You can still write questions by hand.' });
    setView({ kind: 'create', title: `${deckPath(d.decks, initialDeckId).split('::').pop()} quiz`, questions: qs });
  }, [initialDeckId, d.loading, d.decks, d.cards, toast]);

  const join = async () => {
    if (code.trim().length !== 6 || !nick.trim()) return;
    setBusy(true);
    const { data, error } = await db.rpc('quiz_join', { p_code: code.trim(), p_nickname: nick.trim() });
    setBusy(false);
    if (error) {
      toast({ title: 'Could not join', description: error.message, variant: 'destructive' });
      return;
    }
    saveNick(nick.trim());
    setView({ kind: 'play', roomId: data as string });
  };

  const createRoom = async () => {
    if (!hostFor) return;
    setBusy(true);
    const hostNick = playToo ? nick.trim() || 'Host' : null;
    const { data, error } = await db.rpc('quiz_create_room', {
      p_title: hostFor.title,
      p_mode: mode,
      p_questions: hostFor.questions,
      p_host_nickname: hostNick,
    });
    setBusy(false);
    if (error) {
      toast({ title: 'Could not start the room', description: error.message, variant: 'destructive' });
      return;
    }
    if (hostNick) saveNick(hostNick);
    const row = Array.isArray(data) ? data[0] : data;
    setHostFor(null);
    setView({ kind: 'host', roomId: row.room_id });
  };

  const shell = (children: React.ReactNode) => (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="max-w-2xl mx-auto p-4 pb-24">{children}</div>
    </div>
  );

  if (view.kind === 'host') return shell(<HostScreen roomId={view.roomId} onExit={() => setView({ kind: 'home' })} />);
  if (view.kind === 'play') return shell(<PlayScreen roomId={view.roomId} onExit={() => setView({ kind: 'home' })} />);

  if (view.kind === 'create') {
    return shell(
      <>
        <QuizCreator
          initial={{ id: view.id, title: view.title, questions: view.questions }}
          decks={d.decks}
          cards={d.cards}
          onSave={qz.save}
          onHost={(saved) => { setHostFor(saved); }}
          onBack={() => { qz.reload(); setView({ kind: 'home' }); }}
        />
        {hostDialog()}
      </>,
    );
  }

  function hostDialog() {
    return (
      <Dialog open={!!hostFor} onOpenChange={(o) => !o && setHostFor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Host “{hostFor?.title}”</DialogTitle>
            <DialogDescription>Players join with a 6-digit code. Everyone needs internet.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {([
              { id: 'live', title: 'Live', text: 'You control the questions. Everyone answers at the same time.' },
              { id: 'self', title: 'Race', text: 'No host needed. Everyone plays at their own pace on their own phone.' },
            ] as { id: RoomMode; title: string; text: string }[]).map((m) => (
              <button key={m.id} onClick={() => setMode(m.id)} className={`w-full text-left rounded-xl border p-3 min-h-[60px] ${mode === m.id ? 'border-primary bg-primary/10' : 'border-border'}`}>
                <span className="font-semibold">{m.title}</span>
                <span className="block text-sm text-muted-foreground">{m.text}</span>
              </button>
            ))}
            <label className="flex items-center gap-2 pt-2 text-sm min-h-[44px]">
              <input type="checkbox" checked={playToo} onChange={(e) => setPlayToo(e.target.checked)} className="w-5 h-5" />
              I want to play too
            </label>
            {playToo && <Input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Your nickname" maxLength={20} />}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setHostFor(null)}>Cancel</Button>
            <Button onClick={createRoom} disabled={busy || (playToo && !nick.trim())}>Create room</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  // ---------- home ----------
  return shell(
    <>
      <div className="flex items-center gap-2 mb-5">
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><ArrowLeft /></Button>
        <div>
          <h2 className="text-2xl font-black tracking-tight flex items-center gap-2"><Swords size={22} /> Quiz</h2>
          <p className="text-sm text-muted-foreground">Compete with friends using a room code</p>
        </div>
      </div>

      <div className="glass-dark rounded-3xl p-5 space-y-3 mb-5">
        <p className="font-semibold flex items-center gap-2"><LogIn size={18} /> Join a game</p>
        <Input inputMode="numeric" maxLength={6} placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-center text-2xl tracking-[0.3em] h-14 font-black" />
        <Input placeholder="Your nickname" maxLength={20} value={nick} onChange={(e) => setNick(e.target.value)} />
        <Button className="w-full h-12" disabled={busy || code.length !== 6 || !nick.trim()} onClick={join}>Join</Button>
      </div>

      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold flex items-center gap-2"><Library size={18} /> My quizzes</p>
        <Button size="sm" onClick={() => setView({ kind: 'create', title: '', questions: [] })}><Plus /> New quiz</Button>
      </div>

      {qz.loading ? null : qz.quizzes.length === 0 ? (
        <div className="glass-dark rounded-3xl p-6 text-center text-sm text-muted-foreground">
          No quizzes yet. Create one, or hold a flashcard deck in Study and choose Quiz to build one from its cards.
        </div>
      ) : (
        <ul className="space-y-2">
          {qz.quizzes.map((z) => (
            <li key={z.id} className="glass-dark rounded-2xl p-3 flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{z.title}</p>
                <p className="text-xs text-muted-foreground">{z.questions.length} questions</p>
              </div>
              <Button size="sm" onClick={() => setHostFor(z)}><Zap /> Host</Button>
              <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setView({ kind: 'create', id: z.id, title: z.title, questions: z.questions })}><Pencil /></Button>
              <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => qz.remove(z.id)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      {hostDialog()}
    </>,
  );
};

export default QuizHub;
