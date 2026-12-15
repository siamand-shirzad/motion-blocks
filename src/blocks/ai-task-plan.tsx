// AI task plan: the agent proposes a plan before touching anything. Review it,
// then Approve to watch it run: steps work one at a time (spinner), each ends
// in a drawn check tick and a progress bar fills across the top. "Edit plan"
// lets you untick steps you do not want, "Reject" shelves the plan with an
// Undo, and a finished run offers "New run" to start over.
//
// Accessibility: steps are a list; in edit mode each step is a checkbox button;
// progress is a role="progressbar"; status changes are announced through a
// polite live region. The tick drawing is skipped under prefers-reduced-motion.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ListChecks, LoaderCircle, Pencil, RotateCcw, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type PlanStep = { id: string; title: string; detail?: string };

export type AiTaskPlanProps = {
  title?: string;
  steps?: PlanStep[];
  /** Milliseconds each step takes while running. */
  stepMs?: number;
  sound?: boolean;
  className?: string;
};

const DEFAULT_STEPS: PlanStep[] = [
  { id: "a", title: "Back up the current database", detail: "Snapshot kept for 7 days" },
  { id: "b", title: "Rename legacy columns", detail: "3 tables, no downtime" },
  { id: "c", title: "Backfill 48,200 rows", detail: "In batches of 1,000" },
  { id: "d", title: "Update API queries", detail: "12 files" },
  { id: "e", title: "Run the test suite", detail: "About 2 minutes" },
];

type Phase = "review" | "editing" | "running" | "done" | "rejected";
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function AiTaskPlan({ title = "Migrate to the new schema", steps = DEFAULT_STEPS, stepMs = 1100, sound = true, className }: AiTaskPlanProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("review");
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [current, setCurrent] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const active = steps.filter((s) => !skipped.has(s.id));
  const doneCount = phase === "done" ? active.length : phase === "running" ? current : 0;
  const pct = active.length ? (doneCount / active.length) * 100 : 0;

  const run = (i: number) => {
    timer.current = window.setTimeout(() => {
      if (sound) playSound("tick", active.length > 1 ? i / (active.length - 1) : 1);
      if (i + 1 >= active.length) {
        setCurrent(active.length);
        setPhase("done");
        if (sound) playSound("success");
      } else {
        setCurrent(i + 1);
        run(i + 1);
      }
    }, stepMs);
  };
  const approve = () => {
    if (!active.length) return;
    if (sound) playSound("press");
    setPhase("running");
    setCurrent(0);
    run(0);
  };
  const toggleStep = (id: string) => {
    if (sound) playSound(skipped.has(id) ? "check" : "uncheck");
    setSkipped((prev) => {
      const n = new Set(prev);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  };
  const restart = () => {
    window.clearTimeout(timer.current);
    if (sound) playSound("refresh");
    setSkipped(new Set());
    setCurrent(0);
    setPhase("review");
  };

  const btn = "min-h-10 rounded-full px-4 text-sm transition-[background-color,color,transform,opacity] active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div className={cn("w-80 max-w-full overflow-hidden rounded-3xl border bg-card shadow-card", className)}>
      <div role="progressbar" aria-label="Plan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-1 bg-muted">
        <motion.div className="h-full origin-left bg-primary rtl:origin-right" initial={false} animate={{ width: `${pct}%` }} transition={reduce ? { duration: 0 } : spring} />
      </div>
      <div className="p-4">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <ListChecks className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{title}</p>
            <p role="status" aria-live="polite" className="text-[11px] text-muted-foreground">
              {phase === "review" && `${active.length} steps, waiting for your approval`}
              {phase === "editing" && "Untick steps to leave them out"}
              {phase === "running" && `Running step ${Math.min(current + 1, active.length)} of ${active.length}`}
              {phase === "done" && "Plan complete"}
              {phase === "rejected" && "Plan rejected"}
            </p>
          </div>
        </div>

        {phase !== "rejected" && (
          <ol className="mt-3 space-y-0.5">
            {steps.map((s) => {
              const off = skipped.has(s.id);
              const idx = active.findIndex((a) => a.id === s.id);
              const state = off ? "off" : phase === "done" || (phase === "running" && idx < current) ? "done" : phase === "running" && idx === current ? "running" : "idle";
              const row = (
                <>
                  <span className={cn("relative flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] tabular-nums transition-colors", state === "done" && "border-success bg-success text-primary-foreground", state === "running" && "border-primary text-primary", state === "off" && "border-dashed text-muted-foreground", state === "idle" && "text-muted-foreground")}>
                    {state === "done" ? (
                      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <motion.path d="M3.5 8.5 6.5 11.5 12.5 4.5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, ease: "easeOut" }} />
                      </svg>
                    ) : state === "running" ? (
                      <LoaderCircle className="size-3.5 motion-safe:animate-spin" />
                    ) : phase === "editing" ? (
                      state === "off" ? null : <Check className="size-3.5" />
                    ) : (
                      steps.indexOf(s) + 1
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm", state === "off" && "text-muted-foreground line-through")}>{s.title}</span>
                    {s.detail && <span className="block truncate text-[11px] text-muted-foreground">{s.detail}</span>}
                  </span>
                </>
              );
              return (
                <li key={s.id}>
                  {phase === "editing" ? (
                    <button type="button" role="checkbox" aria-checked={!off} onClick={() => toggleStep(s.id)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-start transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      {row}
                    </button>
                  ) : (
                    <div className={cn("flex min-h-11 items-center gap-3 rounded-xl px-2 transition-colors", state === "running" && "bg-accent/50", state === "off" && "opacity-60")}>{row}</div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-3 flex items-center justify-end gap-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {phase === "review" && (
              <motion.div key="r" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring} className="flex flex-1 items-center justify-end gap-1">
                <button type="button" className={cn(btn, "me-auto text-muted-foreground hover:bg-destructive/10 hover:text-destructive")} onClick={() => { if (sound) playSound("close"); setPhase("rejected"); }}>
                  Reject
                </button>
                <button type="button" className={cn(btn, "inline-flex items-center gap-1.5 border hover:bg-muted")} onClick={() => { if (sound) playSound("tap"); setPhase("editing"); }}>
                  <Pencil className="size-3.5" /> Edit plan
                </button>
                <button type="button" className={cn(btn, "bg-primary font-medium text-primary-foreground shadow-card")} onClick={approve}>
                  Approve
                </button>
              </motion.div>
            )}
            {phase === "editing" && (
              <motion.div key="e" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
                <button type="button" disabled={!active.length} className={cn(btn, "bg-primary font-medium text-primary-foreground shadow-card disabled:opacity-40")} onClick={() => { if (sound) playSound("select"); setPhase("review"); }}>
                  Save plan
                </button>
              </motion.div>
            )}
            {phase === "running" && (
              <motion.span key="g" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-h-10 py-2.5 text-xs text-muted-foreground">
                Working… this takes a moment
              </motion.span>
            )}
            {(phase === "done" || phase === "rejected") && (
              <motion.button key="x" type="button" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring} className={cn(btn, "inline-flex items-center gap-1.5 border hover:bg-muted")} onClick={restart}>
                {phase === "done" ? <RotateCcw className="size-3.5" /> : <Undo2 className="size-3.5" />}
                {phase === "done" ? "New run" : "Undo"}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
