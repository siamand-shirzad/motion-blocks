// Timeline lanes: an interactive horizontal Gantt-style lane diagram. Drag any bar
// to shift its schedule, grab either edge handle to resize its duration, and watch
// curved dependency arrows re-route live between connected tasks. Milestones sit on
// the lane as crisp diamonds. Supports undo/redo and keyboard scheduling.
// Accessibility: each task bar is focusable with a descriptive label; ArrowLeft/Right
// shift the bar (Shift+Arrow resizes its end edge); Ctrl/Cmd+Z undoes; changes are
// announced politely. The week grid stays dir="ltr" while surrounding chrome mirrors.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CheckCircle2, Diamond, GitBranch, Redo2, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type TimelineTone = "chart-1" | "chart-2" | "chart-3" | "chart-4" | "success";

export type TimelineTask = {
  id: string;
  lane: string;
  title: string;
  /** Zero-based starting week index (supports fractional values like 0.5). */
  start: number;
  /** Duration in weeks. */
  duration: number;
  tone: TimelineTone;
  done?: boolean;
  /** Optional milestone diamond rendered at start. */
  milestone?: boolean;
  /** Task IDs that must finish before this task starts. */
  dependsOn?: string[];
};

export type TimelineLanesProps = {
  /** Number of weekly columns across the timeline. */
  weeks?: number;
  /** Current position of the "Today" marker line in week units. */
  today?: number;
  defaultTasks?: TimelineTask[];
  onChange?: (tasks: TimelineTask[]) => void;
  /** Show curved dependency connectors between tasks. */
  showDependencies?: boolean;
  /** Snap step in weeks when dragging or resizing (e.g. 0.5 = half week). */
  snap?: number;
  sound?: boolean;
  className?: string;
};

const TONE_VAR: Record<TimelineTone, string> = {
  "chart-1": "var(--chart-1)",
  "chart-2": "var(--chart-2)",
  "chart-3": "var(--chart-3)",
  "chart-4": "var(--chart-4)",
  success: "var(--success)",
};

const SEED_TASKS: TimelineTask[] = [
  { id: "t1", lane: "Research", title: "Field interviews", start: 0, duration: 2, tone: "chart-1", done: true },
  { id: "t2", lane: "Design", title: "Wireframes", start: 1.5, duration: 2.5, tone: "chart-2", dependsOn: ["t1"] },
  { id: "t3", lane: "Build", title: "Core API", start: 2, duration: 3, tone: "chart-4", dependsOn: ["t1"] },
  { id: "t4", lane: "Build", title: "Motion UI", start: 4, duration: 2.5, tone: "chart-2", dependsOn: ["t2", "t3"] },
  { id: "t5", lane: "Launch", title: "Beta release", start: 6.5, duration: 0, tone: "success", milestone: true, dependsOn: ["t4"] },
];

const LANES = ["Research", "Design", "Build", "Launch"];
const LANE_H = 52;
const LABEL_W = 92;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

type DragMode = "move" | "resize-start" | "resize-end";

export function TimelineLanes({
  weeks = 8,
  today = 2.7,
  defaultTasks = SEED_TASKS,
  onChange,
  showDependencies = true,
  snap = 0.5,
  sound = true,
  className,
}: TimelineLanesProps) {
  const reduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackW, setTrackW] = useState(560);
  const [history, setHistory] = useState<{ past: TimelineTask[][]; present: TimelineTask[]; future: TimelineTask[][] }>({
    past: [],
    present: defaultTasks,
    future: [],
  });
  const [selectedId, setSelectedId] = useState<string | null>("t2");
  const [depsOn, setDepsOn] = useState(showDependencies);
  const [announcement, setAnnouncement] = useState("");
  const dragRef = useRef<{
    id: string;
    mode: DragMode;
    pointerId: number;
    startX: number;
    origStart: number;
    origDuration: number;
    before: TimelineTask[];
    lastSnap: number;
  } | null>(null);

  useEffect(() => {
    setDepsOn(showDependencies);
  }, [showDependencies]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0) setTrackW(r.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tasks = history.present;
  const tasksRef = useRef<TimelineTask[]>(tasks);
  tasksRef.current = tasks;
  const safeWeeks = Math.max(4, weeks);
  const safeSnap = snap > 0 ? snap : 0.5;
  const weekPx = trackW / safeWeeks;

  const snapVal = useCallback(
    (v: number) => Math.round(v / safeSnap) * safeSnap,
    [safeSnap],
  );

  const pushHistory = useCallback(
    (next: TimelineTask[], before: TimelineTask[], msg?: string) => {
      setHistory((h) => ({ past: [...h.past.slice(-24), before], present: next, future: [] }));
      onChange?.(next);
      if (msg) setAnnouncement(msg);
    },
    [onChange],
  );

  const undo = () => {
    setHistory((h) => {
      if (!h.past.length) return h;
      const prev = h.past[h.past.length - 1]!;
      onChange?.(prev);
      setAnnouncement("Undid timeline change");
      if (sound) playSound("open");
      return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] };
    });
  };

  const redo = () => {
    setHistory((h) => {
      if (!h.future.length) return h;
      const next = h.future[0]!;
      onChange?.(next);
      setAnnouncement("Redid timeline change");
      if (sound) playSound("select");
      return { past: [...h.past, h.present], present: next, future: h.future.slice(1) };
    });
  };

  const startDrag = (e: ReactPointerEvent<HTMLElement>, task: TimelineTask, mode: DragMode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(task.id);
    dragRef.current = {
      id: task.id,
      mode,
      pointerId: e.pointerId,
      startX: e.clientX,
      origStart: task.start,
      origDuration: task.duration,
      before: tasks,
      lastSnap: mode === "resize-end" ? task.start + task.duration : task.start,
    };
  };

  const moveDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dw = (e.clientX - d.startX) / Math.max(1, weekPx);
    let marker = d.lastSnap;

    setHistory((h) => {
      const next = h.present.map((t) => {
        if (t.id !== d.id) return t;
        if (t.milestone) {
          const nextStart = clamp(snapVal(d.origStart + dw), 0, safeWeeks - 0.1);
          marker = nextStart;
          return { ...t, start: nextStart };
        }
        if (d.mode === "move") {
          const nextStart = clamp(snapVal(d.origStart + dw), 0, safeWeeks - t.duration);
          marker = nextStart;
          return { ...t, start: nextStart };
        }
        if (d.mode === "resize-start") {
          const end = d.origStart + d.origDuration;
          const nextStart = clamp(snapVal(d.origStart + dw), 0, end - safeSnap);
          marker = nextStart;
          return { ...t, start: nextStart, duration: Number((end - nextStart).toFixed(2)) };
        }
        const nextDur = clamp(snapVal(d.origDuration + dw), safeSnap, safeWeeks - d.origStart);
        marker = d.origStart + nextDur;
        return { ...t, duration: Number(nextDur.toFixed(2)) };
      });
      return { ...h, present: next };
    });

    if (marker !== d.lastSnap) {
      d.lastSnap = marker;
      if (sound) playSound("tick", clamp(marker / safeWeeks, 0, 1));
    }
  };

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const latest = tasksRef.current;
    const changed = latest.some((t, i) => t.start !== d.before[i]?.start || t.duration !== d.before[i]?.duration);
    if (changed) {
      const moved = latest.find((t) => t.id === d.id);
      pushHistory(
        latest,
        d.before,
        moved ? `${moved.title} scheduled at week ${moved.start + 1}` : "Schedule updated",
      );
      if (sound) playSound("drop");
    }
  };

  const onTaskKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>, task: TimelineTask) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? safeSnap : -safeSnap;
      const before = tasks;
      const next = tasks.map((t) => {
        if (t.id !== task.id) return t;
        if (e.shiftKey && !t.milestone) {
          return { ...t, duration: Number(clamp(t.duration + delta, safeSnap, safeWeeks - t.start).toFixed(2)) };
        }
        return { ...t, start: Number(clamp(t.start + delta, 0, safeWeeks - t.duration).toFixed(2)) };
      });
      const updated = next.find((t) => t.id === task.id)!;
      pushHistory(next, before, `${task.title}: week ${updated.start + 1}, duration ${updated.duration} weeks`);
      if (sound) playSound("tick", clamp(updated.start / safeWeeks, 0, 1));
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      const next = tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t));
      pushHistory(next, tasks, `${task.title} marked ${task.done ? "in progress" : "done"}`);
      if (sound) playSound(task.done ? "uncheck" : "check");
    }
  };

  const lanes = Array.from(new Set([...LANES, ...tasks.map((t) => t.lane)]));
  const selected = tasks.find((t) => t.id === selectedId) ?? null;

  const taskRowY = (task: TimelineTask) => {
    const laneIdx = lanes.indexOf(task.lane);
    return laneIdx * LANE_H + LANE_H / 2;
  };

  const toggleDone = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const next = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    pushHistory(next, tasks, `${target.title} marked ${target.done ? "in progress" : "done"}`);
    if (sound) playSound(target.done ? "uncheck" : "check");
  };

  return (
    <div className={cn("w-full max-w-3xl overflow-hidden rounded-2xl border bg-card shadow-card select-none", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-4 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-semibold tracking-tight text-foreground">Timeline lanes</p>
          <p className="text-[11px] text-muted-foreground">Drag bars to reschedule, pull edges to resize</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={depsOn}
            onClick={() => {
              setDepsOn((v) => !v);
              if (sound) playSound("select");
            }}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              depsOn ? "border-primary bg-primary/10 text-primary" : "bg-background text-muted-foreground hover:bg-muted",
            )}
          >
            <GitBranch className="size-3.5" />
            Links
          </button>
          <button
            type="button"
            aria-label="Undo"
            disabled={!history.past.length}
            onClick={undo}
            className="flex size-9 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Undo2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!history.future.length}
            onClick={redo}
            className="flex size-9 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Redo2 className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Numeric week timeline stays LTR */}
      <div dir="ltr" className="overflow-x-auto">
        <div className="min-w-[560px]">
          {/* Week header */}
          <div className="flex border-b bg-muted/35">
            <div style={{ width: LABEL_W }} className="shrink-0 border-e px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Lane
            </div>
            <div ref={trackRef} className="relative flex flex-1">
              {Array.from({ length: safeWeeks }, (_, i) => (
                <div
                  key={i}
                  style={{ width: `${100 / safeWeeks}%` }}
                  className="border-e border-border/60 py-2 text-center text-[11px] font-medium text-muted-foreground tabular-nums last:border-e-0"
                >
                  W{i + 1}
                </div>
              ))}
            </div>
          </div>

          {/* Lanes + SVG dependency layer */}
          <div className="relative flex">
            <div style={{ width: LABEL_W }} className="shrink-0 border-e bg-card">
              {lanes.map((lane) => (
                <div key={lane} style={{ height: LANE_H }} className="flex items-center border-b px-3 text-xs font-medium text-foreground last:border-b-0">
                  {lane}
                </div>
              ))}
            </div>

            <div className="relative flex-1 bg-background/50" style={{ height: lanes.length * LANE_H }}>
              {/* Vertical week grid */}
              {Array.from({ length: safeWeeks }, (_, i) => (
                <div
                  key={i}
                  aria-hidden
                  style={{ left: `${(i / safeWeeks) * 100}%`, width: `${100 / safeWeeks}%` }}
                  className="pointer-events-none absolute inset-y-0 border-e border-border/45 last:border-e-0"
                />
              ))}

              {/* Horizontal lane dividers */}
              {lanes.map((lane, i) => (
                <div
                  key={lane}
                  aria-hidden
                  style={{ top: (i + 1) * LANE_H }}
                  className="pointer-events-none absolute inset-x-0 border-b border-border/60 last:border-b-0"
                />
              ))}

              {/* Today marker */}
              {today >= 0 && today <= safeWeeks && (
                <div
                  aria-hidden
                  style={{ left: `${(today / safeWeeks) * 100}%` }}
                  className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-destructive/75"
                >
                  <span className="absolute -top-0.5 start-1/2 size-2 -translate-x-1/2 rounded-full bg-destructive" />
                </div>
              )}

              {/* Dependency connectors */}
              {depsOn && (
                <svg aria-hidden className="pointer-events-none absolute inset-0 z-0 size-full">
                  {tasks.flatMap((t) =>
                    (t.dependsOn ?? []).map((depId) => {
                      const from = tasks.find((x) => x.id === depId);
                      if (!from) return null;
                      const x1 = ((from.start + (from.milestone ? 0 : from.duration)) / safeWeeks) * trackW;
                      const y1 = taskRowY(from);
                      const x2 = (t.start / safeWeeks) * trackW;
                      const y2 = taskRowY(t);
                      const cx = Math.max(18, Math.abs(x2 - x1) * 0.45);
                      const d = `M ${x1} ${y1} C ${x1 + cx} ${y1}, ${x2 - cx} ${y2}, ${x2} ${y2}`;
                      return (
                        <g key={`${depId}-${t.id}`}>
                          <path d={d} fill="none" strokeWidth={1.6} style={{ stroke: "var(--muted-foreground)", opacity: 0.55 }} />
                          <circle cx={x2} cy={y2} r={2.6} style={{ fill: "var(--muted-foreground)", opacity: 0.7 }} />
                        </g>
                      );
                    }),
                  )}
                </svg>
              )}

              {/* Task bars & milestones */}
              {tasks.map((task) => {
                const cy = taskRowY(task);
                const isSelected = selectedId === task.id;
                const color = TONE_VAR[task.tone];

                if (task.milestone) {
                  return (
                    <motion.div
                      key={task.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`Milestone ${task.title}, week ${task.start + 1}`}
                      onPointerDown={(e) => startDrag(e, task, "move")}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      onKeyDown={(e) => onTaskKeyDown(e, task)}
                      onFocus={() => setSelectedId(task.id)}
                      layout={!reduced}
                      transition={{ type: "spring", stiffness: 520, damping: 36 }}
                      style={{
                        left: `${(task.start / safeWeeks) * 100}%`,
                        top: cy - 16,
                      }}
                      className={cn(
                        "group absolute z-20 flex -translate-x-1/2 cursor-grab items-center gap-1.5 rounded-lg px-1.5 py-1 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                        isSelected && "ring-2 ring-primary/40",
                      )}
                    >
                      <Diamond className="size-5 fill-success text-success drop-shadow-sm" />
                      <span className="whitespace-nowrap rounded-md border bg-card px-1.5 py-0.5 text-[11px] font-medium text-foreground shadow-card">
                        {task.title}
                      </span>
                    </motion.div>
                  );
                }

                const leftPct = (task.start / safeWeeks) * 100;
                const widthPct = (task.duration / safeWeeks) * 100;

                return (
                  <div
                    key={task.id}
                    tabIndex={0}
                    role="group"
                    aria-label={`${task.title}, week ${task.start + 1}, ${task.duration} weeks${task.done ? ", done" : ""}`}
                    onPointerDown={(e) => startDrag(e, task, "move")}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onKeyDown={(e) => onTaskKeyDown(e, task)}
                    onFocus={() => setSelectedId(task.id)}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      top: cy - 15,
                      backgroundColor: `color-mix(in oklab, ${color} 18%, var(--card))`,
                      borderColor: `color-mix(in oklab, ${color} 55%, var(--border))`,
                      borderInlineStartColor: color,
                    }}
                    className={cn(
                      "group absolute z-20 flex h-[30px] cursor-grab items-center rounded-lg border border-s-[3px] px-2 text-foreground shadow-card transition-shadow active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      isSelected && "shadow-raised ring-2 ring-primary/30",
                      task.done && "opacity-75",
                    )}
                  >
                    {/* Start resize handle */}
                    <span
                      aria-hidden
                      onPointerDown={(e) => startDrag(e, task, "resize-start")}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      className="absolute inset-y-0 start-0 w-2.5 cursor-ew-resize rounded-s-lg hover:bg-foreground/10"
                    />
                    <span className={cn("flex min-w-0 flex-1 items-center gap-1 truncate text-[11px] font-medium", task.done && "line-through")}>
                      {task.done && <CheckCircle2 className="size-3 shrink-0" />}
                      <span className="truncate">{task.title}</span>
                    </span>
                    {/* End resize handle */}
                    <span
                      aria-hidden
                      onPointerDown={(e) => startDrag(e, task, "resize-end")}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      className="absolute inset-y-0 end-0 w-2.5 cursor-ew-resize rounded-e-lg hover:bg-foreground/10"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Selected task bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/25 px-4 py-2 text-xs">
        {selected ? (
          <>
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="font-medium text-foreground">{selected.title}</span>
              <span>·</span>
              <span className="tabular-nums">
                {selected.milestone ? `Week ${selected.start + 1}` : `W${selected.start + 1} · ${selected.duration}w`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => toggleDone(selected.id)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <CheckCircle2 className={cn("size-3.5", selected.done ? "text-success" : "text-muted-foreground")} />
              {selected.done ? "Completed" : "Mark done"}
            </button>
          </>
        ) : (
          <span className="text-muted-foreground">Select a task bar to inspect or mark done</span>
        )}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
