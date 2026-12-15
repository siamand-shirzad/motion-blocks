// AI approval card: a human-in-the-loop question from an agent. It asks one
// question at a time ("1/3"), offers a few options as a radio list, and moves on
// with Continue (or Skip). Choosing plays a soft select, finishing the last
// question plays success and the card collapses into a summary of the answers.
//
// Accessibility: each question is a radiogroup labelled by its title, options
// are arrow-key navigable radios, the step counter is read as "Question 1 of 3",
// and the new question is announced through a polite live region.

import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, RotateCcw, Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type ApprovalQuestion = { id: string; title: string; hint?: string; options: string[] };

export type AiApprovalCardProps = {
  questions?: ApprovalQuestion[];
  onComplete?: (answers: Record<string, string | null>) => void;
  /** Corner radius in px. */
  corner?: number;
  sound?: boolean;
  className?: string;
};

const DEFAULT_QUESTIONS: ApprovalQuestion[] = [
  { id: "scope", title: "Which pages should I redesign first?", hint: "I can start with one area and move on after you review it.", options: ["Pricing page", "Onboarding flow", "Settings screens"] },
  { id: "tone", title: "What tone should the new copy have?", options: ["Friendly and short", "Neutral and precise", "Playful"] },
  { id: "ship", title: "How should I deliver the changes?", options: ["Open a pull request", "Push to a preview branch", "Just show me the diff"] },
];

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function AiApprovalCard({ questions = DEFAULT_QUESTIONS, onComplete, corner = 24, sound = true, className }: AiApprovalCardProps) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [finished, setFinished] = useState(false);
  const group = useRef<HTMLDivElement>(null);

  const q = questions[index];
  const current = q ? answers[q.id] : undefined;

  const choose = (opt: string) => {
    if (sound) playSound("select");
    setAnswers((a) => ({ ...a, [q.id]: opt }));
  };
  const advance = (next: Record<string, string | null>) => {
    if (index + 1 >= questions.length) {
      if (sound) playSound("success");
      setFinished(true);
      onComplete?.(next);
    } else {
      if (sound) playSound("click");
      setIndex((i) => i + 1);
    }
  };
  const skip = () => {
    const next = { ...answers, [q.id]: null };
    setAnswers(next);
    advance(next);
  };
  const reset = () => {
    if (sound) playSound("refresh");
    setIndex(0);
    setAnswers({});
    setFinished(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const delta = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const radios = Array.from(group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []);
    const i = radios.findIndex((r) => r === document.activeElement);
    const target = radios[(i + delta + radios.length) % radios.length];
    target?.focus();
    target?.click();
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("w-80 max-w-full overflow-hidden border bg-card shadow-card", className)}>
      <AnimatePresence mode="wait" initial={false}>
        {finished ? (
          <motion.div key="done" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring} className="p-4">
            <div className="flex items-center gap-2">
              <motion.span initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.05 }} className="flex size-7 items-center justify-center rounded-full bg-success/15 text-success">
                <Check className="size-4" />
              </motion.span>
              <p className="text-sm font-medium">Thanks, I have what I need</p>
            </div>
            <ul className="mt-3 space-y-1.5">
              {questions.map((x) => (
                <li key={x.id} className="rounded-xl bg-muted/60 px-3 py-2 text-xs">
                  <span className="block text-muted-foreground">{x.title}</span>
                  <span className={cn("font-medium", !answers[x.id] && "text-muted-foreground")}>{answers[x.id] ?? "Skipped"}</span>
                </li>
              ))}
            </ul>
            <button type="button" onClick={reset} className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <RotateCcw className="size-3.5" /> Ask again
            </button>
          </motion.div>
        ) : (
          <motion.div key={q.id} initial={reduce ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -18 }} transition={spring} className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" />
              <span>Agent needs your input</span>
              <span className="ms-auto rounded-full bg-muted px-2 py-0.5 tabular-nums" aria-label={`Question ${index + 1} of ${questions.length}`} dir="ltr">
                {index + 1}/{questions.length}
              </span>
            </div>
            <div className="mt-3 flex gap-1" aria-hidden>
              {questions.map((x, i) => (
                <span key={x.id} className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                  <motion.span className="block h-full origin-left rounded-full bg-primary rtl:origin-right" animate={{ scaleX: i <= index ? 1 : 0 }} transition={spring} />
                </span>
              ))}
            </div>
            <p aria-live="polite" id={`aq-${q.id}`} className="mt-3 text-sm font-medium leading-snug">
              {q.title}
            </p>
            {q.hint && <p className="mt-1 text-xs text-muted-foreground">{q.hint}</p>}
            <div ref={group} role="radiogroup" aria-labelledby={`aq-${q.id}`} onKeyDown={onKey} className="mt-3 space-y-1.5">
              {q.options.map((opt, i) => {
                const on = current === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on || (current == null && i === 0) ? 0 : -1}
                    onClick={() => choose(opt)}
                    className={cn(
                      "relative flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 text-start text-sm transition-[background-color,border-color,transform] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      on ? "border-primary/50 bg-accent text-accent-foreground" : "bg-background hover:bg-muted/60",
                    )}
                  >
                    <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors", on ? "border-primary bg-primary" : "border-input")}>
                      <motion.span initial={false} animate={{ scale: on ? 1 : 0 }} transition={spring} className="size-1.5 rounded-full bg-primary-foreground" />
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button type="button" onClick={skip} className="min-h-10 rounded-full px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                Skip
              </button>
              <button
                type="button"
                disabled={!current}
                onClick={() => advance(answers)}
                className="min-h-10 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card transition-[opacity,transform] active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {index + 1 === questions.length ? "Finish" : "Continue"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
