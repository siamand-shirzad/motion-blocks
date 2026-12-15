// Stepper: a multi-step progress header with Back / Continue. Finishing a
// step fills the connector to the next one on a spring, draws a tick into the
// finished circle, and slides the step's content out in the direction of
// travel while the next slides in. Finished steps are buttons you can press
// to jump back. Circles are <button>s with aria-current="step" on the active
// one, the content region is announced politely, and everything mirrors in
// RTL (connectors fill from the right, content slides the other way).

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type StepperStep = { title: string; content?: ReactNode };

export type StepperProps = {
  steps?: StepperStep[];
  /** Index of the active step; equal to steps.length means all done. */
  step?: number;
  defaultStep?: number;
  onStepChange?: (step: number) => void;
  /** How lively the circles and connectors land, 0 (none) to 100. */
  bounce?: number;
  /** How far the content slides between steps, in px. */
  slide?: number;
  /** Show step titles under the circles. */
  labels?: boolean;
  finishLabel?: string;
  className?: string;
};

const DEFAULT_STEPS: StepperStep[] = [
  { title: "Details", content: "Tell us who you are." },
  { title: "Preferences", content: "Choose how you'd like to work." },
  { title: "Confirm", content: "Look it over and finish." },
];

export function Stepper({
  steps = DEFAULT_STEPS,
  step: controlled,
  defaultStep = 0,
  onStepChange,
  bounce = 40,
  slide = 32,
  labels = true,
  finishLabel = "Finish",
  className,
}: StepperProps) {
  const [inner, setInner] = useState(defaultStep);
  const active = controlled ?? inner;
  const [direction, setDirection] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(steps.length, next));
    if (clamped === active) return;
    setDirection(clamped > active ? 1 : -1);
    setInner(clamped);
    onStepChange?.(clamped);
  };

  const spring = { type: "spring" as const, stiffness: 420, damping: 32 - bounce * 0.2 };
  const done = active >= steps.length;
  const current = steps[Math.min(active, steps.length - 1)];
  const offset = slide * direction * (rtl ? -1 : 1);

  return (
    <div ref={root} className={cn("flex w-full max-w-sm flex-col gap-5", className)}>
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const finished = i < active;
          const isActive = i === active;
          return (
            <li key={s.title} className={cn("flex items-start", i < steps.length - 1 && "flex-1")}>
              <div className="flex w-10 flex-col items-center gap-1.5">
                <motion.button
                  type="button"
                  aria-label={`${s.title}${finished ? ", completed" : ""}`}
                  aria-current={isActive ? "step" : undefined}
                  disabled={!finished}
                  onClick={() => go(i)}
                  animate={{ scale: isActive ? 1.08 : 1 }}
                  transition={spring}
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full border-2 text-sm font-semibold tabular-nums transition-colors duration-300 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    finished && "cursor-pointer border-primary bg-primary text-primary-foreground hover:opacity-90",
                    isActive && "border-primary bg-card text-primary",
                    !finished && !isActive && "border-border bg-card text-muted-foreground",
                  )}
                >
                  {finished ? (
                    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <motion.path d="M3.5 8.5 6.6 11.5 12.5 4.8" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, delay: 0.12, ease: "easeOut" }} />
                    </svg>
                  ) : (
                    <span>{i + 1}</span>
                  )}
                  {isActive && (
                    <motion.span
                      aria-hidden
                      className="absolute -inset-1.5 rounded-full border-2 border-primary/25"
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={spring}
                    />
                  )}
                </motion.button>
                {labels && (
                  <span className={cn("w-20 text-center text-[11px] leading-tight transition-colors", isActive || finished ? "text-foreground" : "text-muted-foreground")}>{s.title}</span>
                )}
              </div>
              {i < steps.length - 1 && (
                <div className="relative mx-1 mt-5 h-0.5 flex-1 -translate-y-1/2 overflow-hidden rounded-full bg-border">
                  <motion.div
                    className="absolute inset-0 origin-left rounded-full bg-primary rtl:origin-right"
                    initial={false}
                    animate={{ scaleX: finished ? 1 : 0 }}
                    transition={{ ...spring, delay: finished && direction > 0 ? 0 : 0.05 }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="relative min-h-20 overflow-hidden" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false} custom={offset}>
          <motion.div
            key={done ? "done" : active}
            custom={offset}
            variants={{
              enter: (o: number) => ({ x: o, opacity: 0, filter: "blur(3px)" }),
              center: { x: 0, opacity: 1, filter: "blur(0px)" },
              exit: (o: number) => ({ x: -o, opacity: 0, filter: "blur(3px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={spring}
            className="flex flex-col gap-1"
          >
            {done ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-success">
                  <Check className="size-4" strokeWidth={3} /> All set
                </p>
                <p className="text-sm text-muted-foreground">You finished every step. You can go back and change anything.</p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">{current.title}</p>
                <div className="text-sm text-muted-foreground">{current.content}</div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => go(active - 1)}
          disabled={active === 0}
          className="h-10 rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
        >
          Back
        </button>
        <motion.button
          type="button"
          onClick={() => go(active + 1)}
          disabled={done}
          whileTap={{ scale: 0.96 }}
          className="flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
        >
          {active === steps.length - 1 ? finishLabel : "Continue"}
          <ArrowRight className="size-4 rtl:-scale-x-100" />
        </motion.button>
      </div>
    </div>
  );
}
