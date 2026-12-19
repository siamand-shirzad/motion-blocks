// Priority queue: a focus stack where only the top task carries the "Now"
// badge. Promote any waiting item to the top slot with a spring layout glide,
// or complete the top item to advance the queue automatically.
//
// Accessibility: real buttons for promote and complete, polite live region
// announcing the active focus task, and reduced-motion aware layout transitions.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, Check, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type PriorityTask = {
  id: string;
  title: string;
  estimate: string;
};

export type PriorityQueueProps = {
  /** Spring bounciness from 0 to 100. */
  bounce?: number;
  className?: string;
};

const SEED: PriorityTask[] = [
  { id: "pq-1", title: "Ship keyboard focus fixes", estimate: "20m" },
  { id: "pq-2", title: "Reply to billing escalation", estimate: "10m" },
  { id: "pq-3", title: "Draft release changelog", estimate: "15m" },
  { id: "pq-4", title: "Clean up stale feature flags", estimate: "25m" },
];

export function PriorityQueue({ bounce = 34, className }: PriorityQueueProps) {
  const reduced = useReducedMotion();
  const [items, setItems] = useState<PriorityTask[]>(SEED);
  const [doneCount, setDoneCount] = useState(0);

  const spring = reduced
    ? { duration: 0.14 }
    : { type: "spring" as const, stiffness: 360 + bounce * 2.2, damping: Math.round(30 - bounce * 0.14) };

  const promote = (id: string) => {
    playSound("pop");
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (!target) return prev;
      return [target, ...prev.filter((i) => i.id !== id)];
    });
  };

  const complete = (id: string) => {
    playSound("check");
    setItems((prev) => prev.filter((i) => i.id !== id));
    setDoneCount((n) => n + 1);
  };

  const reset = () => {
    playSound("refresh");
    setItems(SEED);
    setDoneCount(0);
  };

  return (
    <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold tracking-tight">Priority queue</p>
        <span className="text-xs text-muted-foreground tabular-nums">{doneCount} done</span>
      </div>

      {items.length ? (
        <ul className="space-y-2" aria-label="Priority tasks">
          <AnimatePresence initial={false}>
            {items.map((item, idx) => {
              const isNow = idx === 0;
              return (
                <motion.li
                  key={item.id}
                  layout={!reduced}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={spring}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors",
                    isNow ? "border-primary/35 bg-primary/5 shadow-card" : "bg-background",
                  )}
                >
                  <button
                    type="button"
                    aria-label={`Complete ${item.title}`}
                    onClick={() => complete(item.id)}
                    className={cn(
                      "relative flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors after:absolute after:-inset-2 after:content-[''] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      isNow ? "border-primary bg-primary text-primary-foreground hover:opacity-90" : "border-border text-transparent hover:border-foreground hover:text-foreground",
                    )}
                  >
                    <Check className="size-3.5 stroke-[2.5]" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {isNow && (
                        <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                          Now
                        </span>
                      )}
                      <span className={cn("truncate text-xs", isNow ? "font-semibold text-foreground" : "font-medium text-muted-foreground")}>
                        {item.title}
                      </span>
                    </div>
                  </div>

                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{item.estimate}</span>

                  {!isNow && (
                    <button
                      type="button"
                      aria-label={`Promote ${item.title} to top`}
                      onClick={() => promote(item.id)}
                      className="relative flex size-7 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground after:absolute after:-inset-1.5 after:content-[''] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-6 text-center">
          <p className="text-sm font-medium">Queue complete</p>
          <button
            type="button"
            onClick={reset}
            className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <RotateCcw className="size-3" />
            Reset queue
          </button>
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {items[0] ? `Current focus: ${items[0].title}` : "All tasks completed"}
      </p>
    </div>
  );
}
