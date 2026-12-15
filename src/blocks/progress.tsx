// Progress: a thin progress bar whose fill glides on a spring. Hover (or
// focus) the track and it swells, a pill rides the head of the fill with the
// exact percentage, and an optional light sweep runs across the filled part.
// The track is a real role="progressbar" with aria-valuenow, so screen readers
// get the number without the hover. The fill grows from the inline start, so
// it mirrors in RTL.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type ProgressProps = {
  /** 0–100. */
  value?: number;
  label?: string;
  /** Text after the percentage in the hover pill, e.g. "12s left". */
  hint?: string;
  /** Track height at rest, in px. It doubles on hover. */
  thickness?: number;
  /** Grow the track and show the pill on hover. */
  expandOnHover?: boolean;
  /** A soft sweep of light over the filled part. */
  shimmer?: boolean;
  className?: string;
};

export function Progress({
  value = 62,
  label = "Progress",
  hint,
  thickness = 6,
  expandOnHover = true,
  shimmer = true,
  className,
}: ProgressProps) {
  const pct = Math.min(100, Math.max(0, value));
  const [hover, setHover] = useState(false);
  const reduce = useReducedMotion();
  const open = expandOnHover && hover;
  const done = pct >= 100;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-valuetext={hint ? `${Math.round(pct)}%, ${hint}` : `${Math.round(pct)}%`}
      tabIndex={0}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className={cn(
        "relative flex w-full cursor-default items-center rounded-full py-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <motion.div
        className="relative w-full overflow-hidden rounded-full bg-muted"
        initial={false}
        animate={{ height: open ? thickness * 2 : thickness }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
      >
        <motion.div
          className={cn("absolute inset-y-0 start-0 overflow-hidden rounded-full", done ? "bg-success" : "bg-primary")}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 140, damping: 24 }}
        >
          {shimmer && !done && !reduce && (
            <motion.span
              aria-hidden
              className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-primary-foreground/45 to-transparent"
              initial={{ left: "-60%" }}
              animate={{ left: "120%" }}
              transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.4 }}
            />
          )}
        </motion.div>
      </motion.div>

      {/* The pill rides the head of the fill. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute bottom-full start-0 w-full"
        initial={false}
        animate={{ paddingInlineStart: `${pct}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 24 }}
      >
        <AnimatePresence>
          {open && (
            <motion.div
              className="w-max -translate-x-1/2 rtl:translate-x-1/2"
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 520, damping: 32 }}
            >
              <div dir="ltr" className="rounded-full bg-popover px-2.5 py-1 text-xs font-medium tabular-nums text-popover-foreground shadow-raised">
                {Math.round(pct)}%{hint && <span className="ms-1.5 text-muted-foreground">{hint}</span>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
