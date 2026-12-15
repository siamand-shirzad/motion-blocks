// Progress tracker: a row (or column) of steps joined by a rail. Press a step,
// or the Back / Continue buttons, and the rail fills toward it on a spring;
// completed steps pop a check mark in turn and the current step breathes with
// a soft ring. Each step is a real <button> with aria-current="step", and the
// rail grows from the inline start so the tracker mirrors in RTL.

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type TrackerStep = { label: string; detail?: string };

export type ProgressTrackerProps = {
  steps?: TrackerStep[];
  /** Index of the current step. */
  current?: number;
  onChange?: (index: number) => void;
  orientation?: "horizontal" | "vertical";
  /** How lively the check marks land, 0–100. */
  bounce?: number;
  /** Delay between steps as they complete, in ms. */
  stagger?: number;
  /** Let people jump to any step by pressing it. */
  clickable?: boolean;
  className?: string;
};

const DEFAULT_STEPS: TrackerStep[] = [
  { label: "Ordered", detail: "Mon, 9:41" },
  { label: "Packed", detail: "Mon, 15:20" },
  { label: "Shipped", detail: "Tue, 08:05" },
  { label: "Delivered", detail: "Expected Wed" },
];

export function ProgressTracker({
  steps = DEFAULT_STEPS,
  current = 1,
  onChange,
  orientation = "horizontal",
  bounce = 50,
  stagger = 90,
  clickable = true,
  className,
}: ProgressTrackerProps) {
  const last = Math.max(1, steps.length - 1);
  const at = Math.min(steps.length - 1, Math.max(0, current));
  const vertical = orientation === "vertical";
  const fill = `${(at / last) * 100}%`;
  // Steps complete in order away from where the tracker last stood, following the rail.
  const prev = useRef(at);
  const from = prev.current;
  useEffect(() => {
    prev.current = at;
  }, [at]);
  const pop = { type: "spring" as const, stiffness: 520, damping: 30 - bounce * 0.2 };

  return (
    <ol className={cn("relative flex", vertical ? "flex-col gap-5" : "w-full items-start justify-between", className)}>
      {/* The rail runs between the centres of the first and last dots. */}
      <span
        aria-hidden
        className={cn("absolute rounded-full bg-muted", vertical ? "start-[19px] top-5 bottom-5 w-0.5" : "inset-x-5 top-[19px] h-0.5")}
      >
        <motion.span
          className={cn("absolute start-0 top-0 rounded-full bg-primary", vertical ? "w-full" : "h-full")}
          initial={false}
          animate={vertical ? { height: fill } : { width: fill }}
          transition={{ type: "spring", stiffness: 160, damping: 24 }}
        />
      </span>

      {steps.map((step, i) => {
        const done = i < at;
        const active = i === at;
        // Steps further from where the rail last was wait a little longer.
        const delay = (Math.abs(i - from) * stagger) / 1000;
        return (
          <li key={step.label} className={cn("relative flex", vertical ? "items-center gap-3" : "w-10 flex-col items-center")}>
            <button
              type="button"
              disabled={!clickable}
              aria-current={active ? "step" : undefined}
              aria-label={`${step.label}${done ? ", completed" : active ? ", current" : ""}`}
              onClick={() => onChange?.(i)}
              className="group relative flex size-10 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default"
            >
              {active && (
                <motion.span
                  aria-hidden
                  className="absolute inset-0.5 rounded-full bg-primary/20"
                  animate={{ scale: [1, 1.3, 1], opacity: [0.8, 0, 0.8] }}
                  transition={{ duration: 2, ease: "easeInOut", repeat: Infinity }}
                />
              )}
              <motion.span
                className={cn(
                  "relative flex size-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors duration-300",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && "border-primary bg-card text-primary",
                  !done && !active && "border-border bg-card text-muted-foreground group-enabled:group-hover:border-ring",
                )}
                initial={false}
                animate={{ scale: active ? 1.08 : 1 }}
                whileTap={clickable ? { scale: 0.9 } : undefined}
                transition={pop}
              >
                {done ? (
                  <motion.span key="check" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...pop, delay }}>
                    <Check className="size-4" strokeWidth={3} />
                  </motion.span>
                ) : (
                  <span dir="ltr" className="tabular-nums">{i + 1}</span>
                )}
              </motion.span>
            </button>
            <div className={cn(vertical ? "text-start" : "absolute top-11 w-24 text-center")}>
              <p className={cn("text-xs font-medium transition-colors", done || active ? "text-foreground" : "text-muted-foreground")}>{step.label}</p>
              {step.detail && <p className="text-[11px] text-muted-foreground">{step.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
