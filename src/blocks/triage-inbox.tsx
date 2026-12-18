// Triage inbox: a fast decision queue for incoming tasks. Accept a task into
// Today, snooze it to Tomorrow, or dismiss it, with an Undo bar for the last
// move. Each card glides out in the direction of its decision.
//
// Accessibility: real buttons with clear labels, keyboard shortcuts (A / S / D
// when focused inside), polite status announcements, and reduced-motion aware.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Archive, Check, Clock, Inbox, RotateCcw, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type TriageItem = {
  id: string;
  title: string;
  source: string;
  tag: string;
};

export type TriageInboxProps = {
  /** Spring bounciness from 0 to 100. */
  bounce?: number;
  className?: string;
};

const SEED: TriageItem[] = [
  { id: "tr-1", title: "Approve revised gypsum quote", source: "Harbor Lofts", tag: "Sales" },
  { id: "tr-2", title: "Sign off Friday pallet count", source: "Aisle 4", tag: "Ops" },
  { id: "tr-3", title: "Confirm courier pickup slot", source: "Westbrook", tag: "Dispatch" },
  { id: "tr-4", title: "Review Q2 margin report", source: "Finance", tag: "Review" },
];

type Decision = "today" | "snooze" | "archive";

export function TriageInbox({ bounce = 30, className }: TriageInboxProps) {
  const reduced = useReducedMotion();
  const [queue, setQueue] = useState<TriageItem[]>(SEED);
  const [counts, setCounts] = useState<Record<Decision, number>>({ today: 0, snooze: 0, archive: 0 });
  const [last, setLast] = useState<{ item: TriageItem; decision: Decision } | null>(null);
  const [exitDir, setExitDir] = useState<number>(1);

  const spring = reduced
    ? { duration: 0.14 }
    : { type: "spring" as const, stiffness: 360 + bounce * 2, damping: Math.round(30 - bounce * 0.14) };

  const act = (decision: Decision) => {
    const head = queue[0];
    if (!head) return;
    setExitDir(decision === "today" ? 1 : decision === "archive" ? -1 : 0);
    setQueue((prev) => prev.slice(1));
    setCounts((prev) => ({ ...prev, [decision]: prev[decision] + 1 }));
    setLast({ item: head, decision });
  };

  const undo = () => {
    if (!last) return;
    setQueue((prev) => [last.item, ...prev]);
    setCounts((prev) => ({ ...prev, [last.decision]: Math.max(0, prev[last.decision] - 1) }));
    setLast(null);
  };

  const reset = () => {
    setQueue(SEED);
    setCounts({ today: 0, snooze: 0, archive: 0 });
    setLast(null);
  };

  const current = queue[0];

  return (
    <div
      className={cn("w-full max-w-sm rounded-2xl border bg-card p-4 shadow-card", className)}
      onKeyDown={(e) => {
        if (!current) return;
        const k = e.key.toLowerCase();
        if (k === "a") act("today");
        else if (k === "s") act("snooze");
        else if (k === "d") act("archive");
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Inbox className="size-4 text-primary" />
          <p className="text-sm font-semibold tracking-tight">Triage inbox</p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
          {queue.length} left
        </span>
      </div>

      <div className="relative min-h-[7.25rem]">
        <AnimatePresence initial={false}>
          {current ? (
            <motion.div
              key={current.id}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: exitDir * 56, y: exitDir === 0 ? -18 : 0, scale: 0.95 }}
              transition={spring}
              className="rounded-xl border bg-background p-3.5 shadow-card"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>{current.source}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">{current.tag}</span>
              </div>
              <p className="text-sm font-medium text-foreground">{current.title}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {queue.length > 1 ? `Next up: ${queue[1]!.title}` : "Last item in inbox"}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex min-h-[7.25rem] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-4 text-center"
            >
              <Check className="mb-1.5 size-5 text-success" />
              <p className="text-sm font-medium">Inbox cleared</p>
              <button
                type="button"
                onClick={reset}
                className="mt-2 inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="size-3" />
                Refill queue
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          disabled={!current}
          onClick={() => act("today")}
          className="flex h-9 items-center justify-center gap-1 rounded-xl bg-primary px-2 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Check className="size-3.5" />
          Today
        </button>
        <button
          type="button"
          disabled={!current}
          onClick={() => act("snooze")}
          className="flex h-9 items-center justify-center gap-1 rounded-xl border bg-background px-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Clock className="size-3.5 text-muted-foreground" />
          Snooze
        </button>
        <button
          type="button"
          disabled={!current}
          onClick={() => act("archive")}
          className="flex h-9 items-center justify-center gap-1 rounded-xl border bg-background px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Archive className="size-3.5" />
          Archive
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] text-muted-foreground tabular-nums">
        <span>Today {counts.today} · Snoozed {counts.snooze} · Archived {counts.archive}</span>
        {last && (
          <button
            type="button"
            onClick={undo}
            className="inline-flex items-center gap-1 font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            <Undo2 className="size-3" />
            Undo
          </button>
        )}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {last ? `Moved ${last.item.title} to ${last.decision}` : `${queue.length} tasks remaining`}
      </p>
    </div>
  );
}
