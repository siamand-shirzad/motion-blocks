// Streak counter: a celebratory daily habit streak card. Press Check in to
// ignite today's slot on the 7-day strip, spring the day count upward, and
// pulse the flame medallion.
//
// Accessibility: real buttons, polite live status announcement, tabular digits,
// and reduced motion replaces the vertical roll and spark ring with a fade.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Flame, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type StreakCounterProps = {
  /** Starting streak length before today's check-in. */
  startDays?: number;
  /** Spring bounciness from 0 to 100. */
  bounce?: number;
  className?: string;
};

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function StreakCounter({ startDays = 6, bounce = 40, className }: StreakCounterProps) {
  const reduced = useReducedMotion();
  const [checkedToday, setCheckedToday] = useState(false);
  const [pulse, setPulse] = useState(0);

  const count = checkedToday ? startDays + 1 : startDays;
  const filledCount = Math.min(DAYS.length, checkedToday ? 7 : 6);
  const spring = reduced
    ? { duration: 0.14 }
    : { type: "spring" as const, stiffness: 360 + bounce * 2, damping: Math.round(28 - bounce * 0.16) };

  const toggle = () => {
    setCheckedToday((prev) => {
      const next = !prev;
      if (next) setPulse((n) => n + 1);
      return next;
    });
  };

  return (
    <div className={cn("w-full max-w-xs rounded-2xl border bg-card p-5 shadow-card", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative flex size-12 items-center justify-center">
            {!reduced && pulse > 0 && checkedToday && (
              <motion.span
                key={pulse}
                aria-hidden
                initial={{ scale: 0.7, opacity: 0.75 }}
                animate={{ scale: 1.75, opacity: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-warning"
              />
            )}
            <motion.div
              animate={checkedToday ? (reduced ? { opacity: 1 } : { scale: [1, 1.16, 1], rotate: [0, -6, 4, 0] }) : { scale: 1, rotate: 0 }}
              transition={reduced ? { duration: 0.14 } : { duration: 0.45 }}
              className={cn(
                "flex size-12 items-center justify-center rounded-2xl border transition-colors",
                checkedToday ? "border-warning/40 bg-warning/15 text-warning" : "border-border bg-muted text-muted-foreground",
              )}
            >
              <Flame className="size-6" />
            </motion.div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <div className="relative h-8 min-w-[2ch] overflow-hidden text-2xl font-semibold leading-8 tracking-tight tabular-nums">
                <AnimatePresence initial={false}>
                  <motion.span
                    key={count}
                    initial={reduced ? { opacity: 0 } : { y: checkedToday ? 20 : -20, opacity: 0 }}
                    animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
                    exit={reduced ? { opacity: 0 } : { y: checkedToday ? -20 : 20, opacity: 0 }}
                    transition={spring}
                    className="absolute inset-0 flex items-center"
                  >
                    {count}
                  </motion.span>
                </AnimatePresence>
              </div>
              <span className="text-sm font-medium text-muted-foreground">day streak</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {checkedToday ? "Full week complete" : "1 check-in away from a full week"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Week progress">
        {DAYS.map((day, idx) => {
          const lit = idx < filledCount;
          const isToday = idx === DAYS.length - 1;
          return (
            <div key={idx} className="flex flex-col items-center gap-1">
              <motion.div
                animate={{ scale: lit ? 1 : 0.92 }}
                transition={spring}
                className={cn(
                  "flex size-8 items-center justify-center rounded-xl border text-xs font-medium transition-colors",
                  lit
                    ? isToday
                      ? "border-warning/40 bg-warning/15 text-warning"
                      : "border-primary/25 bg-primary/10 text-primary"
                    : "border-dashed border-border bg-muted/40 text-muted-foreground",
                )}
              >
                {lit ? <Check className="size-3.5 stroke-[2.5]" /> : day}
              </motion.div>
              <span className="text-[10px] font-medium text-muted-foreground">{day}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          className={cn(
            "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            checkedToday ? "border bg-muted text-foreground hover:bg-accent" : "bg-primary text-primary-foreground hover:opacity-95",
          )}
        >
          {checkedToday ? <RotateCcw className="size-3.5" /> : <Flame className="size-3.5" />}
          {checkedToday ? "Undo today" : "Log today"}
        </button>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {checkedToday ? `Streak reached ${count} days` : `Streak at ${count} days`}
      </p>
    </div>
  );
}
