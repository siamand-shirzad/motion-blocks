// Thinking: the collapsible "reasoning" row an AI answer shows while it works.
// It opens on its own with a shimmering "Thinking" header, and the steps
// arrive one at a time with their own small icons. When the last step lands,
// the header settles on "Thought for 6s" and the panel folds away; press the
// header to open or close it again. The header is a real <button> with
// aria-expanded and aria-controls, and new steps are announced politely. The
// timeline sits on the inline-start side, so it mirrors in RTL.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookOpen, Brain, ChevronDown, Lightbulb, Search, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ThinkingStep = { text: string; icon?: "search" | "read" | "idea" | "think" };

export type ThinkingProps = {
  steps?: ThinkingStep[];
  /** Time between steps, in ms. */
  stepDelay?: number;
  /** Fold the panel away when thinking finishes. */
  autoCollapse?: boolean;
  /** Sweep of light across the header while thinking. */
  shimmer?: boolean;
  onDone?: () => void;
  className?: string;
};

const ICONS: Record<NonNullable<ThinkingStep["icon"]>, LucideIcon> = { search: Search, read: BookOpen, idea: Lightbulb, think: Brain };

const DEFAULT_STEPS: ThinkingStep[] = [
  { text: "Reading the question about refund timelines", icon: "think" },
  { text: "Searching the help centre for “refund policy”", icon: "search" },
  { text: "Reading Refunds and returns, section 3", icon: "read" },
  { text: "Card refunds take 5–10 business days; store credit is instant", icon: "idea" },
];

/** Text with a band of light running across it. */
export function ShimmerLabel({ children, active }: { children: string; active: boolean }) {
  const reduce = useReducedMotion();
  if (!active || reduce) return <span>{children}</span>;
  return (
    <motion.span
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage: "linear-gradient(90deg, var(--muted-foreground) 0%, var(--muted-foreground) 40%, var(--foreground) 50%, var(--muted-foreground) 60%, var(--muted-foreground) 100%)",
        backgroundSize: "250% 100%",
      }}
      initial={{ backgroundPosition: "100% 0" }}
      animate={{ backgroundPosition: "0% 0" }}
      transition={{ duration: 1.6, ease: "linear", repeat: Infinity }}
    >
      {children}
    </motion.span>
  );
}

export function Thinking({ steps = DEFAULT_STEPS, stepDelay = 1100, autoCollapse = true, shimmer = true, onDone, className }: ThinkingProps) {
  const [shown, setShown] = useState(0);
  const [open, setOpen] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(performance.now());
  const done = shown >= steps.length;
  const panel = useId();

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Reveal steps one at a time.
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : stepDelay);
    return () => window.clearTimeout(t);
  }, [shown, done, stepDelay]);

  // Finish: freeze the timer and fold away.
  useEffect(() => {
    if (!done) return;
    setElapsed(Math.max(1, Math.round((performance.now() - started.current) / 1000)));
    onDoneRef.current?.();
    if (!autoCollapse) return;
    const t = window.setTimeout(() => setOpen(false), 700);
    return () => window.clearTimeout(t);
  }, [done, autoCollapse]);

  return (
    <div className={cn("w-full", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
        className="-ms-2 flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Brain className={cn("size-4", !done && "text-primary")} />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={done ? "done" : "thinking"}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
          >
            {done ? `Thought for ${elapsed}s` : <ShimmerLabel active={shimmer}>Thinking</ShimmerLabel>}
          </motion.span>
        </AnimatePresence>
        <motion.span initial={false} animate={{ rotate: open ? 180 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 28 }} className="flex">
          <ChevronDown className="size-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panel}
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
            className="overflow-hidden"
          >
            <ol aria-live="polite" className="relative ms-2 space-y-2.5 border-s ps-4 pt-1 pb-1">
              <AnimatePresence initial={false}>
                {steps.slice(0, shown).map((step, i) => {
                  const Icon = ICONS[step.icon ?? "think"];
                  const latest = i === shown - 1 && !done;
                  return (
                    <motion.li
                      key={i}
                      layout
                      className="relative flex items-start gap-2 text-[13px] leading-5"
                      initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    >
                      <span className="absolute -start-[21px] top-1.5 size-2.5 rounded-full border-2 border-card bg-border" />
                      <Icon className={cn("mt-0.5 size-3.5 shrink-0", latest ? "text-primary" : "text-muted-foreground")} />
                      <span className={latest ? "text-foreground" : "text-muted-foreground"}>{step.text}</span>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
