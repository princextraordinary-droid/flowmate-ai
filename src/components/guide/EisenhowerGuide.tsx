import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const SEEN_KEY = 'flowmate_seen_eisenhower_guide';

const QUADS = [
  {
    key: 'Q1', icon: '🔥', title: 'Do first', rule: 'Urgent + Important',
    plain: 'It has a deadline and it really matters.',
    examples: 'Assignment due today · Exam tomorrow · Registration closing tonight',
    action: 'Do it now, before anything else.',
    box: 'bg-red-500/15 border-red-500/50', text: 'text-red-400',
  },
  {
    key: 'Q2', icon: '📅', title: 'Schedule', rule: 'Not urgent + Important',
    plain: 'It matters a lot, but nothing forces you to do it today.',
    examples: 'Revising a little each week · A project due next month · Sleep and exercise · Applying for internships',
    action: 'Pick a day and time. This box is where good grades come from.',
    box: 'bg-blue-500/15 border-blue-500/50', text: 'text-blue-400',
  },
  {
    key: 'Q3', icon: '👤', title: 'Delegate or shrink', rule: 'Urgent + Not important',
    plain: 'It feels pressing, but it does not help your goals.',
    examples: 'Group-chat pings · Small favours · Some errands and calls',
    action: 'Ask someone else, say no politely, or give it ten minutes.',
    box: 'bg-amber-500/15 border-amber-500/50', text: 'text-amber-400',
  },
  {
    key: 'Q4', icon: '🗑️', title: 'Drop it', rule: 'Not urgent + Not important',
    plain: 'No deadline and no real value.',
    examples: 'Endless scrolling · Binge-watching · Busywork you made up',
    action: 'Delete it, or keep it for rest time on purpose.',
    box: 'bg-slate-500/15 border-slate-500/50', text: 'text-slate-400',
  },
];

/** The picture: a 2 x 2 grid with the two questions on its edges. */
export const EisenhowerPicture: React.FC = () => (
  <div className="w-full select-none" role="img" aria-label="Eisenhower matrix: four boxes made from urgent and important">
    <div className="grid grid-cols-[28px_1fr_1fr] gap-1.5">
      <div />
      <div className="text-center text-[11px] font-bold tracking-wide text-muted-foreground">URGENT</div>
      <div className="text-center text-[11px] font-bold tracking-wide text-muted-foreground">NOT URGENT</div>

      <div className="flex items-center justify-center"><span className="-rotate-90 whitespace-nowrap text-[11px] font-bold tracking-wide text-muted-foreground">IMPORTANT</span></div>
      {[QUADS[0], QUADS[1]].map((c) => (
        <div key={c.key} className={`rounded-2xl border p-3 min-h-[110px] flex flex-col items-center justify-center text-center ${c.box}`}>
          <span className="text-2xl">{c.icon}</span>
          <span className={`font-black text-sm mt-1 ${c.text}`}>{c.title}</span>
          <span className="text-[11px] text-muted-foreground mt-0.5">{c.rule}</span>
        </div>
      ))}

      <div className="flex items-center justify-center"><span className="-rotate-90 whitespace-nowrap text-[11px] font-bold tracking-wide text-muted-foreground">NOT IMPORTANT</span></div>
      {[QUADS[2], QUADS[3]].map((c) => (
        <div key={c.key} className={`rounded-2xl border p-3 min-h-[110px] flex flex-col items-center justify-center text-center ${c.box}`}>
          <span className="text-2xl">{c.icon}</span>
          <span className={`font-black text-sm mt-1 ${c.text}`}>{c.title}</span>
          <span className="text-[11px] text-muted-foreground mt-0.5">{c.rule}</span>
        </div>
      ))}
    </div>
  </div>
);

const STEPS = ['Two questions', 'The matrix', 'The four boxes', 'Using Flowmate'] as const;

export const EisenhowerGuideDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);
  const last = step === STEPS.length - 1;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step === 0 ? 'How Flowmate sorts your tasks' : STEPS[step]}</DialogTitle>
          <DialogDescription>The Eisenhower matrix · step {step + 1} of {STEPS.length}</DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <div className="space-y-4">
            <p className="text-base">For every task, ask yourself <strong>two questions</strong>. The answers tell you what to do with it.</p>
            <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4">
              <p className="font-black">⏰ Is it urgent?</p>
              <p className="text-sm text-muted-foreground mt-1">There is a deadline soon, or someone is waiting for you.</p>
            </div>
            <div className="rounded-2xl border border-blue-500/40 bg-blue-500/10 p-4">
              <p className="font-black">⭐ Is it important?</p>
              <p className="text-sm text-muted-foreground mt-1">It moves you toward what you care about: grades, health, skills, your future.</p>
            </div>
            <p className="text-sm text-muted-foreground">Something can be urgent without being important (a message that wants a reply now), and important without being urgent (studying a little every week). Mixing them up is why days feel busy but nothing moves forward.</p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Two questions make four boxes. Every task belongs in exactly one.</p>
            <EisenhowerPicture />
          </div>
        )}

        {step === 2 && (
          <ul className="space-y-3">
            {QUADS.map((c) => (
              <li key={c.key} className={`rounded-2xl border p-3 ${c.box}`}>
                <p className="font-black"><span className="mr-1">{c.icon}</span><span className={c.text}>{c.title}</span> <span className="text-xs font-medium text-muted-foreground">· {c.rule}</span></p>
                <p className="text-sm mt-1">{c.plain}</p>
                <p className="text-xs text-muted-foreground mt-1">e.g. {c.examples}</p>
                <p className="text-sm font-semibold mt-1.5">→ {c.action}</p>
              </li>
            ))}
          </ul>
        )}

        {step === 3 && (
          <div className="space-y-3 text-sm">
            <p className="text-base">A simple routine:</p>
            <ol className="list-decimal pl-5 space-y-2">
              <li>Add every task and pick its box.</li>
              <li>Clear <strong>Do first</strong> before anything else.</li>
              <li>Give each <strong>Schedule</strong> task a day, so it never turns into an emergency.</li>
              <li>Say no to, or shrink, the last two boxes.</li>
            </ol>
            <p className="text-muted-foreground">Aim to spend most of your week in <strong>Schedule</strong>. The more you plan ahead, the fewer fires you fight.</p>
            <p className="text-muted-foreground">You can reopen this guide any time with the <strong>?</strong> button.</p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => (step === 0 ? onClose() : setStep(step - 1))}>
            {step === 0 ? 'Skip' : (<><ChevronLeft /> Back</>)}
          </Button>
          <div className="flex gap-1.5" aria-hidden>
            {STEPS.map((_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i === step ? 'bg-primary' : 'bg-white/20'}`} />)}
          </div>
          <Button onClick={() => (last ? onClose() : setStep(step + 1))}>
            {last ? 'Got it' : (<>Next <ChevronRight /></>)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Drop-in: renders a "?" button and opens the guide automatically the first time.
 * Usage: <EisenhowerGuide />
 */
const EisenhowerGuide: React.FC<{ className?: string }> = ({ className }) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(SEEN_KEY)) setOpen(true);
    } catch {
      /* storage blocked: just don't auto-open */
    }
  }, []);
  const close = () => {
    setOpen(false);
    try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* ignore */ }
  };
  return (
    <>
      <Button variant="ghost" size="icon" className={className} aria-label="How the Eisenhower matrix works" onClick={() => setOpen(true)}>
        <HelpCircle />
      </Button>
      <EisenhowerGuideDialog open={open} onClose={close} />
    </>
  );
};

export default EisenhowerGuide;
