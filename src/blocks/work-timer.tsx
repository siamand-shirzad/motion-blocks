// Work timer: a live task focus timer and session log. Pick an active task,
// start or pause the clock, and log finished blocks into the compact entry
// list below.
//
// Accessibility: real buttons, tabular numerals for the running clock, polite
// status updates when logging time, and reduced-motion aware transitions.

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Pause, Play, Plus, Timer } from "lucide-react";

import { cn } from "@/lib/cn";

export type WorkTimerProps = {
  /** Start with the timer running. */
  autoStart?: boolean;
  className?: string;
};

const TASKS = [
  { id: "quote", label: "Harbor quote revision" },
  { id: "count", label: "Aisle 4 cycle count" },
  { id: "call", label: "Westbrook follow-up" },
];

type Entry = { id: string; task: string; seconds: number };

const formatClock = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export function WorkTimer({ autoStart = false, className }: WorkTimerProps) {
  const reduced = useReducedMotion();
  const [taskId, setTaskId] = useState(TASKS[0]!.id);
  const [running, setRunning] = useState(autoStart);
  const [seconds, setSeconds] = useState(254);
  const [entries, setEntries] = useState<Entry[]>([
    { id: "e1", task: "Dispatch manifest check", seconds: 1080 },
  ]);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const activeTask = TASKS.find((t) => t.id === taskId) ?? TASKS[0]!;

  const logSession = () => {
    if (seconds <= 0) return;
    const entry: Entry = { id: `log-${Date.now()}`, task: activeTask.label, seconds };
    setEntries((prev) => [entry, ...prev].slice(0, 3));
    setAnnouncement(`Logged ${formatClock(seconds)} on ${activeTask.label}`);
    setRunning(false);
    setSeconds(0);
  };

  return (
    <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={cn("relative flex size-2.5 items-center justify-center rounded-full", running ? "bg-success" : "bg-muted-foreground/40")}>
            {running && !reduced && (
              <motion.span
                animate={{ scale: [1, 2.2], opacity: [0.6, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                className="absolute inset-0 rounded-full bg-success"
              />
            )}
          </span>
          <span className="text-xs font-medium text-muted-foreground">{running ? "Tracking" : "Paused"}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Timer className="size-3.5" />
          Focus block
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Active task">
        {TASKS.map((t) => {
          const active = t.id === taskId;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTaskId(t.id)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border bg-background px-3.5 py-3">
        <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums" dir="ltr">
          {formatClock(seconds)}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            aria-label={running ? "Pause timer" : "Start timer"}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {running ? "Pause" : "Start"}
          </button>
          <button
            type="button"
            disabled={seconds === 0}
            onClick={logSession}
            aria-label="Log time entry"
            className="flex h-9 items-center gap-1 rounded-xl border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-3.5" />
            Log
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <p className="text-[11px] font-medium text-muted-foreground">Recent entries</p>
        <AnimatePresence initial={false}>
          {entries.map((entry) => (
            <motion.div
              key={entry.id}
              layout={!reduced}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={reduced ? { duration: 0.12 } : { type: "spring", stiffness: 420, damping: 32 }}
              className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs"
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate text-foreground">
                <Check className="size-3 shrink-0 text-success" />
                <span className="truncate">{entry.task}</span>
              </span>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums" dir="ltr">
                {formatClock(entry.seconds)}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <p role="status" aria-live="polite" className="sr-only">{announcement}</p>
    </div>
  );
}
