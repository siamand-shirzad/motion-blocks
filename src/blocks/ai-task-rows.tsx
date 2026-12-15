// AI task rows: a live list of what an agent is working on. Each row shows a
// status mark and, while running, a progress bar that fills on its own; when a
// row finishes the next queued one starts. Failed rows offer Retry, which puts
// the row back to running and (in this demo) lets it finish. "Reset" restores
// the starting state so the sequence can be replayed.
//
// Accessibility: the list is a polite live region of rows with text statuses
// (never colour alone), progress bars are role="progressbar" with values and
// every control is a real button. Under prefers-reduced-motion the bars still
// advance but without the shimmer or spring movement.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CircleX, Clock, LoaderCircle, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type TaskStatus = "queued" | "running" | "failed" | "done";
export type AgentTask = { id: string; title: string; note?: string; status: TaskStatus; progress?: number; error?: string };

export type AiTaskRowsProps = {
  tasks?: AgentTask[];
  /** Progress points per second for a running row. */
  speed?: number;
  sound?: boolean;
  className?: string;
};

const DEFAULT_TASKS: AgentTask[] = [
  { id: "1", title: "Import 1,284 customer records", note: "customers.csv", status: "done", progress: 100 },
  { id: "2", title: "Deduplicate by email address", note: "42 duplicates merged", status: "running", progress: 38 },
  { id: "3", title: "Enrich company names", note: "Lookup service", status: "failed", progress: 12, error: "Rate limited by the lookup service" },
  { id: "4", title: "Write summary to the CRM", note: "Waits for the steps above", status: "queued", progress: 0 },
];

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function AiTaskRows({ tasks: initial = DEFAULT_TASKS, speed = 16, sound = true, className }: AiTaskRowsProps) {
  const reduce = useReducedMotion();
  const [tasks, setTasks] = useState<AgentTask[]>(initial);
  const userStarted = useRef(new Set<string>());
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const active = tasks.some((t) => t.status === "running");
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setTasks((prev) => {
        let finishedByUser = false;
        const next = prev.map((t) => {
          if (t.status !== "running") return t;
          const progress = Math.min(100, (t.progress ?? 0) + (speed / 1000) * 120 * (0.6 + ((t.id.charCodeAt(0) % 5) / 5)));
          if (progress < 100) return { ...t, progress };
          if (userStarted.current.delete(t.id)) finishedByUser = true;
          return { ...t, progress: 100, status: "done" as const, note: "Finished just now" };
        });
        // Free slot: start the first queued row once nothing else runs.
        if (!next.some((t) => t.status === "running")) {
          const i = next.findIndex((t) => t.status === "queued");
          if (i >= 0) next[i] = { ...next[i], status: "running", note: "Started automatically" };
        }
        if (finishedByUser && soundRef.current) queueMicrotask(() => playSound("success"));
        return next;
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [active, speed]);

  const retry = (id: string) => {
    if (sound) playSound("press");
    userStarted.current.add(id);
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: "running", progress: 0, error: undefined, note: "Retrying…" } : t)));
  };
  const reset = () => {
    if (sound) playSound("refresh");
    userStarted.current.clear();
    setTasks(initial);
  };

  const done = tasks.filter((t) => t.status === "done").length;

  return (
    <div className={cn("w-80 max-w-full rounded-3xl border bg-card p-2 shadow-card", className)}>
      <div className="flex items-center justify-between px-3 pb-1 pt-2">
        <p className="text-xs font-medium text-muted-foreground">
          <span className="tabular-nums text-foreground">{done}</span> of <span className="tabular-nums">{tasks.length}</span> tasks done
        </p>
        <button type="button" onClick={reset} aria-label="Reset tasks" className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-[background-color,transform] hover:bg-muted hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <RotateCcw className="size-3.5" />
        </button>
      </div>
      <ul aria-live="polite" className="space-y-0.5">
        {tasks.map((t) => {
          const failed = t.status === "failed";
          return (
            <motion.li layout transition={spring} key={t.id} className={cn("rounded-2xl px-3 py-2.5", failed && "bg-destructive/5")}>
              <div className="flex items-center gap-3">
                <span className="relative flex size-6 shrink-0 items-center justify-center">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={t.status}
                      initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 520, damping: 26 }}
                      className={cn("flex size-6 items-center justify-center rounded-full", t.status === "done" && "bg-success/15 text-success", t.status === "running" && "text-primary", failed && "bg-destructive/15 text-destructive", t.status === "queued" && "text-muted-foreground")}
                    >
                      {t.status === "done" ? <Check className="size-3.5" /> : t.status === "running" ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : failed ? <CircleX className="size-3.5" /> : <Clock className="size-3.5" />}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm", t.status === "queued" && "text-muted-foreground")}>{t.title}</p>
                  <p className={cn("truncate text-[11px]", failed ? "text-destructive" : "text-muted-foreground")}>
                    {failed ? t.error : t.note}
                  </p>
                </div>
                {failed && (
                  <motion.button
                    type="button"
                    initial={reduce ? false : { opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={spring}
                    onClick={() => retry(t.id)}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border bg-background px-3 text-xs font-medium transition-[background-color,transform] hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <RotateCcw className="size-3" /> Retry
                  </motion.button>
                )}
                {t.status === "running" && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{Math.round(t.progress ?? 0)}%</span>}
              </div>
              <AnimatePresence initial={false}>
                {t.status === "running" && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={spring}
                    className="overflow-hidden"
                  >
                    <div role="progressbar" aria-label={t.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(t.progress ?? 0)} className="ms-9 mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full origin-left rounded-full bg-primary transition-[width] duration-150 ease-linear rtl:origin-right" style={{ width: `${t.progress ?? 0}%` }} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
