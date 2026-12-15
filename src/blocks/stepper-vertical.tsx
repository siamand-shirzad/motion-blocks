// Vertical stepper: a column of steps joined by a rail. The active step opens
// its body on a spring (height to auto) while the previous one folds shut;
// finishing a step fills the rail down to the next circle and draws a tick
// into the finished circle. Finished steps keep a one-line summary and can be
// reopened by pressing their header.
// Headers are real buttons with aria-expanded and aria-current="step" on the
// active one; future steps are disabled until reached. The column layout
// needs no mirroring, and logical spacing keeps it right in RTL.

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type StepperVerticalStep = {
  title: string;
  description?: string;
  /** Shown under a finished step's title. */
  summary?: string;
  content?: ReactNode;
};

export type StepperVerticalProps = {
  steps?: StepperVerticalStep[];
  /** Active step; equal to steps.length means everything is done. */
  step?: number;
  defaultStep?: number;
  onStepChange?: (step: number) => void;
  /** How lively bodies and rails land, 0 (none) to 100. */
  bounce?: number;
  /** Let people open steps they have not reached yet. */
  freeNavigation?: boolean;
  /** Rail style between circles. */
  rail?: "solid" | "dashed";
  finishLabel?: string;
  className?: string;
};

const DEFAULT_STEPS: StepperVerticalStep[] = [
  { title: "Create workspace", description: "Name it and choose a URL.", summary: "Northwind · northwind.app", content: "Your workspace holds every board, doc and teammate." },
  { title: "Invite teammates", description: "Add people by email.", summary: "3 invites sent", content: "Teammates get an email with a link that expires in 7 days." },
  { title: "Connect calendar", description: "Sync your meetings.", summary: "Google Calendar", content: "We only read free and busy times, never event details." },
  { title: "Pick a plan", description: "Start free, upgrade any time.", summary: "Team · monthly", content: "Every plan includes unlimited boards and a 14-day trial." },
];

export function StepperVertical({
  steps = DEFAULT_STEPS,
  step: controlled,
  defaultStep = 0,
  onStepChange,
  bounce = 30,
  freeNavigation = false,
  rail = "solid",
  finishLabel = "Finish",
  className,
}: StepperVerticalProps) {
  const [inner, setInner] = useState(defaultStep);
  const active = controlled ?? inner;
  // The step whose body is open; normally the active one, but finished steps can be reopened.
  const [open, setOpen] = useState<number | null>(null);
  const shown = open ?? active;
  const reduced = useReducedMotion();
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 340, damping: 34 - bounce * 0.2 };
  const allDone = active >= steps.length;

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(steps.length, next));
    setOpen(null);
    setInner(clamped);
    onStepChange?.(clamped);
  };

  return (
    <ol className={cn("flex w-full max-w-sm flex-col", className)}>
      {steps.map((s, i) => {
        const finished = i < active;
        const isActive = i === active;
        const isOpen = i === shown && !allDone;
        const reachable = freeNavigation || i <= active;
        const last = i === steps.length - 1;
        return (
          <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
            <div className="flex flex-col items-center">
              <motion.span
                aria-hidden
                className={cn(
                  "relative mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums",
                  finished ? "border-primary bg-primary text-primary-foreground" : isActive ? "border-primary bg-card text-primary" : "border-border bg-card text-muted-foreground",
                )}
                initial={false}
                animate={{ scale: isActive ? 1.08 : 1 }}
                transition={spring}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {finished ? (
                    <motion.span key="tick" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring}>
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                        <motion.path d="M5 12.5 L10 17.5 L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : 0.1 }} />
                      </svg>
                    </motion.span>
                  ) : (
                    <motion.span key="num" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring}>
                      {i + 1}
                    </motion.span>
                  )}
                </AnimatePresence>
                {isActive && !reduced && (
                  <motion.span
                    className="absolute -inset-1 rounded-full border-2 border-primary/40"
                    initial={{ opacity: 0.8, scale: 0.9 }}
                    animate={{ opacity: 0, scale: 1.35 }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                  />
                )}
              </motion.span>
              {!last && (
                <span className={cn("relative my-1 w-0.5 flex-1 overflow-hidden rounded-full", rail === "dashed" ? "bg-[repeating-linear-gradient(to_bottom,var(--border)_0_4px,transparent_4px_8px)]" : "bg-border")}>
                  <motion.span
                    className="absolute inset-0 origin-top rounded-full bg-primary"
                    initial={false}
                    animate={{ scaleY: finished ? 1 : 0 }}
                    transition={spring}
                  />
                </span>
              )}
            </div>
            <div className={cn("min-w-0", !last && "pb-3")}>
              <button
                type="button"
                disabled={!reachable}
                aria-expanded={isOpen}
                aria-current={isActive ? "step" : undefined}
                onClick={() => setOpen(i === active ? null : isOpen ? active : i)}
                className="flex min-h-10 w-full flex-col items-start justify-center rounded-lg px-2 py-1 text-start transition-colors enabled:hover:bg-muted disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className={cn("text-sm font-medium", !finished && !isActive && "text-muted-foreground")}>{s.title}</span>
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={finished && !isOpen ? "summary" : "desc"}
                    className={cn("text-xs", finished && !isOpen ? "text-success" : "text-muted-foreground")}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: reduced ? 0 : 0.18 }}
                  >
                    {finished && !isOpen ? (s.summary ?? "Done") : s.description}
                  </motion.span>
                </AnimatePresence>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key="body"
                    className="overflow-hidden"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={spring}
                  >
                    <div className="px-2 pt-1 pb-2">
                      <div className="text-xs leading-relaxed text-muted-foreground">{s.content}</div>
                      <div className="mt-3 flex gap-2">
                        {i === active ? (
                          <>
                            <button
                              type="button"
                              onClick={() => go(active + 1)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground shadow-card transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            >
                              {last ? finishLabel : "Continue"}
                            </button>
                            {i > 0 && (
                              <button
                                type="button"
                                onClick={() => go(active - 1)}
                                className="inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                              >
                                Back
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => go(i)}
                            className="inline-flex h-9 items-center rounded-lg border bg-card px-3 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                          >
                            {finished ? "Edit this step" : "Start here"}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </li>
        );
      })}
      <AnimatePresence>
        {allDone && (
          <motion.li
            className="mt-2 flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm font-medium text-success"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={spring}
          >
            <Check className="size-4" aria-hidden />
            <span className="flex-1">All set. Your workspace is ready.</span>
            <button
              type="button"
              onClick={() => go(0)}
              className="min-h-10 rounded-lg px-2 text-xs text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Start over
            </button>
          </motion.li>
        )}
      </AnimatePresence>
    </ol>
  );
}
