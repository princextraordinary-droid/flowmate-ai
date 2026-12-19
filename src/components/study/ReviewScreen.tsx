import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Lightbulb, Plus, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Rating, previewLabels } from '@/lib/scheduler';
import { CardRow, DeckRow, LogRow, StudyExtra, buildQueue, deckOptions, deckPath } from '@/lib/studyQueue';
import { escapeHtml, renderCloze } from '@/lib/cloze';

interface Props {
  deck: DeckRow;
  decks: DeckRow[];
  cards: CardRow[];
  logs: LogRow[];
  extra: StudyExtra;
  onAnswer: (card: CardRow, rating: Rating, timeMs: number) => Promise<void>;
  onBack: () => void;
  onAdd: () => void;
  onCustom: () => void;
}

const html = (s: string) => ({ __html: escapeHtml(s).replace(/\n/g, '<br>') });

/** Character diff (LCS) used for type-in cards, like Anki's green/red comparison. */
function diffChars(typed: string, expected: string) {
  const a = [...typed];
  const b = [...expected];
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const typedOut: { ch: string; ok: boolean }[] = [];
  const expectedOut: { ch: string; ok: boolean }[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      typedOut.push({ ch: a[i], ok: true });
      expectedOut.push({ ch: b[j], ok: true });
      i++; j++;
    } else if (j >= b.length || (i < a.length && dp[i + 1][j] >= dp[i][j + 1])) {
      typedOut.push({ ch: a[i], ok: false });
      i++;
    } else {
      expectedOut.push({ ch: b[j], ok: false });
      j++;
    }
  }
  return { typedOut, expectedOut };
}

const Chars: React.FC<{ parts: { ch: string; ok: boolean }[]; badClass: string }> = ({ parts, badClass }) => (
  <span className="font-mono text-lg break-all">
    {parts.map((p, k) => (
      <span key={k} className={p.ok ? 'text-emerald-400' : badClass}>{p.ch === ' ' ? '\u00A0' : p.ch}</span>
    ))}
  </span>
);

const ReviewScreen: React.FC<Props> = ({ deck, decks, cards, logs, extra, onAnswer, onBack, onAdd, onCustom }) => {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [typed, setTyped] = useState('');
  const shownAt = useRef(Date.now());
  const busy = useRef(false);

  const now = new Date();
  const queue = useMemo(
    () => buildQueue(deck.id, decks, cards, logs, new Date(), extra),
    // recompute whenever data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deck.id, decks, cards, logs, extra],
  );
  const card = queue.cards[0];

  useEffect(() => {
    setShowAnswer(false);
    setShowHint(false);
    setTyped('');
    shownAt.current = Date.now();
  }, [card?.id, card?.reps]);

  const answer = async (r: Rating) => {
    if (!card || busy.current) return;
    busy.current = true;
    try {
      await onAnswer(card, r, Date.now() - shownAt.current);
    } finally {
      busy.current = false;
    }
  };

  const header = (
    <div className="flex items-center justify-between gap-2 mb-4">
      <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
      <div className="min-w-0 flex-1 text-center">
        <p className="text-sm font-semibold truncate">{deckPath(decks, deck.id)}</p>
      </div>
      <div className="flex gap-3 text-sm font-semibold tabular-nums">
        <span className={`text-sky-400 ${card?.state === 'new' ? 'underline' : ''}`}>{queue.new}</span>
        <span className={`text-red-400 ${card && (card.state === 'learning' || card.state === 'relearning') ? 'underline' : ''}`}>{queue.learning}</span>
        <span className={`text-emerald-400 ${card?.state === 'review' ? 'underline' : ''}`}>{queue.review}</span>
      </div>
    </div>
  );

  if (!card) {
    return (
      <div className="pb-28">
        {header}
        <div className="glass-dark rounded-3xl p-8 text-center space-y-4 mt-8">
          <p className="text-2xl font-black">Congratulations!</p>
          <p className="text-muted-foreground">You have finished this deck for now.</p>
          <div className="flex flex-col gap-2 pt-2">
            <Button onClick={onCustom}><Zap /> Custom study</Button>
            <Button variant="outline" onClick={onAdd}><Plus /> Add cards</Button>
            <Button variant="ghost" onClick={onBack}>Back to decks</Button>
          </div>
        </div>
      </div>
    );
  }

  const labels = previewLabels(card, deckOptions(decks.find((d) => d.id === card.deck_id) ?? deck), now);
  const buttons: { r: Rating; name: string; cls: string }[] = [
    { r: 1, name: 'Again', cls: 'bg-red-500/90 hover:bg-red-500 text-white' },
    { r: 2, name: 'Hard', cls: 'bg-amber-500/90 hover:bg-amber-500 text-white' },
    { r: 3, name: 'Good', cls: 'bg-emerald-500/90 hover:bg-emerald-500 text-white' },
    { r: 4, name: 'Easy', cls: 'bg-sky-500/90 hover:bg-sky-500 text-white' },
  ];

  const cloze = card.card_type === 'cloze';
  const expected = card.back.trim().replace(/\s+/g, ' ');
  const typedClean = typed.trim().replace(/\s+/g, ' ');
  const diff = card.card_type === 'type' && showAnswer ? diffChars(typedClean, expected) : null;

  return (
    <div className="pb-40">
      {header}
      <div className="glass-dark rounded-3xl p-6 min-h-[45vh] space-y-5">
        {/* Question */}
        {cloze ? (
          <div className="text-xl leading-relaxed text-center [&_.cloze-blank]:text-sky-400 [&_.cloze-blank]:font-bold [&_.cloze-answer]:text-sky-400 [&_.cloze-answer]:font-bold"
            dangerouslySetInnerHTML={{ __html: renderCloze(card.front, card.ord, showAnswer ? 'back' : 'front') }} />
        ) : (
          <div className="text-xl leading-relaxed text-center" dangerouslySetInnerHTML={html(card.front)} />
        )}

        {/* Type-in box */}
        {card.card_type === 'type' && !showAnswer && (
          <Input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setShowAnswer(true)}
            placeholder="Type the answer" className="text-center text-lg" />
        )}

        {/* Hint */}
        {card.hint && !showAnswer && (
          showHint ? (
            <p className="text-center text-amber-400 text-sm">{card.hint}</p>
          ) : (
            <button onClick={() => setShowHint(true)} className="mx-auto flex items-center gap-1 text-amber-400 text-sm min-h-[44px]">
              <Lightbulb size={16} /> Hint
            </button>
          )
        )}

        {/* Answer */}
        {showAnswer && (
          <>
            {!cloze && <hr className="border-white/15" />}
            {card.card_type === 'basic' && <div className="text-xl leading-relaxed text-center text-emerald-300" dangerouslySetInnerHTML={html(card.back)} />}
            {card.card_type === 'type' && diff && (
              <div className="text-center space-y-2">
                {typedClean && <div><Chars parts={diff.typedOut} badClass="text-red-400 line-through" /></div>}
                <div><Chars parts={diff.expectedOut} badClass="text-amber-400" /></div>
              </div>
            )}
            {card.extra && <div className="text-sm text-muted-foreground text-center italic" dangerouslySetInnerHTML={html(card.extra)} />}
          </>
        )}
      </div>

      {/* Bottom controls */}
      <div className="fixed left-0 right-0 bottom-0 z-40 p-4 glass-dark">
        <div className="max-w-4xl mx-auto">
          {!showAnswer ? (
            <Button className="w-full h-14 text-base" onClick={() => setShowAnswer(true)}>Show answer</Button>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {buttons.map((b) => (
                <button key={b.r} onClick={() => answer(b.r)} className={`rounded-2xl py-2 min-h-[60px] flex flex-col items-center justify-center ${b.cls}`}>
                  <span className="text-[11px] opacity-90">{labels[b.r]}</span>
                  <span className="text-sm font-bold">{b.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReviewScreen;
