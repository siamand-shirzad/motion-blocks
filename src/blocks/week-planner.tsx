// Week planner: seven day columns (or five) with task cards you drag between
// days. The card lifts and tilts while dragged, the column under the pointer
// lights up with a dashed drop zone, and on release the card lands at the
// spot you aimed for inside that column. Today's column is tinted and badged,
// and past days dim. Each column has a quick-add field (Enter adds).
//
// Accessibility: cards are focusable; Left / Right arrow moves the focused
// card to the previous / next day (mirrored in RTL) and the move is announced
// in a polite live region. Dragging is pointer-only sugar on top of that.

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Check, GripVertical, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type PlannerTag = "design" | "build" | "ops" | "sales";

export type PlannerTask = {
  id: string;
  title: string;
  /** Local day as YYYY-MM-DD. */
  day: string;
  tag?: PlannerTag;
  /** Initials of the assignee. */
  assignee?: string;
  done?: boolean;
};

export type WeekPlannerProps = {
  tasks?: PlannerTask[];
  defaultTasks?: PlannerTask[];
  onChange?: (tasks: PlannerTask[]) => void;
  /** Any date inside the week to show. Defaults to today. */
  weekOf?: Date;
  /** 0 = Sunday, 1 = Monday, 6 = Saturday. */
  weekStartsOn?: 0 | 1 | 6;
  /** Hide Saturday and Sunday columns. */
  weekdaysOnly?: boolean;
  /** How strongly the lifted card tilts, in degrees. */
  tilt?: number;
  className?: string;
};

const TAGS: Record<PlannerTag, { label: string; dot: string }> = {
  design: { label: "Design", dot: "bg-chart-4" },
  build: { label: "Build", dot: "bg-chart-1" },
  ops: { label: "Ops", dot: "bg-chart-2" },
  sales: { label: "Sales", dot: "bg-chart-3" },
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function WeekPlanner({
  tasks: controlled,
  defaultTasks = [],
  onChange,
  weekOf,
  weekStartsOn = 1,
  weekdaysOnly = false,
  tilt = 2,
  className,
}: WeekPlannerProps) {
  const [inner, setInner] = useState(defaultTasks);
  const tasks = controlled ?? inner;
  const commit = (next: PlannerTask[]) => {
    setInner(next);
    onChange?.(next);
  };

  const todayIso = iso(new Date());
  const days = useMemo(() => {
    const base = weekOf ?? new Date();
    const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    start.setDate(start.getDate() - ((start.getDay() - weekStartsOn + 7) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    }).filter((d) => !weekdaysOnly || (d.getDay() !== 0 && d.getDay() !== 6));
  }, [weekOf, weekStartsOn, weekdaysOnly]);

  const [overDay, setOverDay] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [announce, setAnnounce] = useState("");
  const board = useRef<HTMLDivElement>(null);

  const dayLabel = (d: Date) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(d);

  const moveTask = (id: string, day: string, pointerY?: number) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    const rest = tasks.filter((t) => t.id !== id);
    let index = rest.length;
    if (pointerY !== undefined && board.current) {
      // Land before the first card in that column whose middle is below the pointer.
      const cards = Array.from(board.current.querySelectorAll<HTMLElement>(`[data-day="${day}"] [data-task]`)).filter((el) => el.dataset.task !== id);
      const before = cards.find((el) => {
        const r = el.getBoundingClientRect();
        return pointerY < r.top + r.height / 2;
      });
      if (before) index = rest.findIndex((t) => t.id === before.dataset.task);
      else {
        const last = cards[cards.length - 1];
        index = last ? rest.findIndex((t) => t.id === last.dataset.task) + 1 : rest.length;
      }
    }
    const next = [...rest];
    next.splice(Math.max(0, index), 0, { ...task, day });
    commit(next);
    if (task.day !== day) setAnnounce(`${task.title} moved to ${dayLabel(fromIso(day))}`);
  };

  const dayAt = (x: number, y: number) =>
    document
      .elementsFromPoint(x, y)
      .find((el): el is HTMLElement => el instanceof HTMLElement && el.dataset.day !== undefined)?.dataset.day ?? null;

  const addTask = (day: string) => {
    const title = draft.trim();
    if (title) commit([...tasks, { id: `t${Date.now()}`, title, day }]);
    setDraft("");
    setAdding(null);
  };

  return (
    <div className={cn("w-full", className)}>
      <LayoutGroup>
        <div ref={board} className="grid gap-2 overflow-x-auto pb-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(8.5rem, 1fr))` }}>
          {days.map((d) => {
            const key = iso(d);
            const isToday = key === todayIso;
            const past = key < todayIso;
            const list = tasks.filter((t) => t.day === key);
            const over = overDay === key;
            return (
              <section
                key={key}
                data-day={key}
                aria-label={dayLabel(d)}
                className={cn(
                  "flex min-h-52 flex-col rounded-xl border p-2 transition-colors duration-200",
                  isToday ? "border-primary/40 bg-primary/5" : "bg-card",
                  over && "border-dashed border-primary bg-accent/60",
                )}
              >
                <header className="mb-2 flex items-center justify-between gap-1 px-1">
                  <div className="min-w-0">
                    <p className={cn("text-[11px] font-medium uppercase tracking-wide", isToday ? "text-primary" : "text-muted-foreground")}>
                      {new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d)}
                    </p>
                    <p className={cn("text-lg font-semibold leading-tight tabular-nums", past && "text-muted-foreground")}>
                      {d.getDate()}
                      {isToday && <span className="ms-1.5 rounded-full bg-primary px-1.5 py-0.5 align-middle text-[10px] font-medium text-primary-foreground">Today</span>}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Add a task on ${dayLabel(d)}`}
                    onClick={() => setAdding(key)}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Plus className="size-4" />
                  </button>
                </header>

                <ul className="flex flex-1 flex-col gap-1.5">
                  <AnimatePresence initial={false}>
                    {list.map((task) => (
                      <motion.li
                        key={task.id}
                        layout="position"
                        layoutId={task.id}
                        data-task={task.id}
                        tabIndex={0}
                        aria-label={`${task.title}. Press Left or Right arrow to move to another day.`}
                        drag
                        dragSnapToOrigin
                        dragMomentum={false}
                        dragElastic={0.12}
                        whileDrag={{ scale: 1.05, rotate: tilt, zIndex: 40, boxShadow: "0 16px 32px -12px oklch(0 0 0 / 0.35)" }}
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: past && !task.done ? 0.75 : 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        onDrag={(_, info) => setOverDay(dayAt(info.point.x - window.scrollX, info.point.y - window.scrollY))}
                        onDragEnd={(_, info) => {
                          const target = dayAt(info.point.x - window.scrollX, info.point.y - window.scrollY);
                          setOverDay(null);
                          if (target) moveTask(task.id, target, info.point.y - window.scrollY);
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                          const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                          const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
                          const next = days[days.findIndex((x) => iso(x) === task.day) + step];
                          if (!next) return;
                          e.preventDefault();
                          moveTask(task.id, iso(next));
                          requestAnimationFrame(() => board.current?.querySelector<HTMLElement>(`[data-task="${task.id}"]`)?.focus());
                        }}
                        className="group relative cursor-grab touch-none select-none rounded-lg border bg-card p-2 shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
                      >
                        <div className="flex items-start gap-1.5">
                          <GripVertical className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground" aria-hidden />
                          <p className={cn("min-w-0 flex-1 text-[13px] leading-snug", task.done && "text-muted-foreground line-through")}>{task.title}</p>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={!!task.done}
                            aria-label={`Mark "${task.title}" done`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => commit(tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))}
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                              task.done ? "border-success bg-success text-primary-foreground" : "hover:bg-muted",
                            )}
                          >
                            {task.done && <Check className="size-3" />}
                          </button>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between ps-5">
                          {task.tag ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <span className={cn("size-1.5 rounded-full", TAGS[task.tag].dot)} />
                              {TAGS[task.tag].label}
                            </span>
                          ) : (
                            <span />
                          )}
                          {task.assignee && (
                            <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[9px] font-semibold text-muted-foreground">{task.assignee}</span>
                          )}
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                  {list.length === 0 && adding !== key && (
                    <li className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-4 text-[11px] text-muted-foreground/70">
                      {over ? "Drop here" : "Nothing planned"}
                    </li>
                  )}
                </ul>

                {adding === key && (
                  <input
                    autoFocus
                    value={draft}
                    placeholder="New task, Enter to add"
                    aria-label={`New task for ${dayLabel(d)}`}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={() => addTask(key)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") addTask(key);
                      if (e.key === "Escape") {
                        setDraft("");
                        setAdding(null);
                      }
                    }}
                    className="mt-1.5 h-9 w-full rounded-lg border bg-background px-2 text-[13px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                )}
              </section>
            );
          })}
        </div>
      </LayoutGroup>
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
    </div>
  );
}
