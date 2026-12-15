// Task table: a compact work table with status chips you can change in place,
// due dates coloured by urgency (overdue, today, this week), priority flags,
// a status filter row with live counts, search, and sortable headers.
//
// Click a status chip to open its menu (arrow keys + Enter, Escape to close);
// the menu is positioned from the chip's rectangle and flips above when there
// is no room below. Rows reorder with a layout spring when a sort or filter
// changes. The tick circle completes a task without opening the menu.
//
// Accessibility: real <table> semantics with aria-sort on headers, the status
// menu is role="menu" with roving focus, chips and rows carry text labels (never
// colour alone).

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ArrowDown, ArrowUp, ChevronsUpDown, CircleCheck, Flag, Search } from "lucide-react";

import { cn } from "@/lib/cn";

export type TaskStatus = "todo" | "progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type TaskRow = {
  id: string;
  title: string;
  project?: string;
  assignee: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** YYYY-MM-DD */
  due: string;
};

export type TaskTableProps = {
  tasks?: TaskRow[];
  defaultTasks?: TaskRow[];
  onChange?: (tasks: TaskRow[]) => void;
  /** Show the search box and status filter row. */
  filters?: boolean;
  /** Row height: compact or comfortable. */
  density?: "compact" | "comfortable";
  className?: string;
};

const STATUS: Record<TaskStatus, { label: string; chip: string; dot: string }> = {
  todo: { label: "To do", chip: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
  progress: { label: "In progress", chip: "bg-primary/12 text-primary", dot: "bg-primary" },
  review: { label: "In review", chip: "bg-chart-4/15 text-chart-4", dot: "bg-chart-4" },
  done: { label: "Done", chip: "bg-success/15 text-success", dot: "bg-success" },
};
const STATUS_ORDER: TaskStatus[] = ["todo", "progress", "review", "done"];
const PRIORITY: Record<TaskPriority, { label: string; tone: string; rank: number }> = {
  low: { label: "Low", tone: "text-muted-foreground", rank: 0 },
  medium: { label: "Medium", tone: "text-chart-1", rank: 1 },
  high: { label: "High", tone: "text-warning", rank: 2 },
  urgent: { label: "Urgent", tone: "text-destructive", rank: 3 },
};

type SortKey = "title" | "status" | "priority" | "due";

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const dueDays = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - startOfDay(new Date())) / 86400000);
};
const dueText = (iso: string) => {
  const n = dueDays(iso);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(y, m - 1, d));
};

function StatusMenu({ anchor, value, onPick, onClose }: { anchor: HTMLElement; value: TaskStatus; onPick: (s: TaskStatus) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [index, setIndex] = useState(STATUS_ORDER.indexOf(value));

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const r = anchor.getBoundingClientRect();
    const h = menu.offsetHeight;
    const w = menu.offsetWidth;
    const top = r.bottom + 6 + h > window.innerHeight ? r.top - h - 6 : r.bottom + 6;
    const rtl = getComputedStyle(anchor).direction === "rtl";
    const left = Math.min(Math.max(8, rtl ? r.right - w : r.left), window.innerWidth - w - 8);
    setPos({ top, left });
  }, [anchor]);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose();
    };
    const dismiss = () => onClose();
    document.addEventListener("pointerdown", down);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", down);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [anchor, onClose]);

  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]')[index]?.focus();
  }, [index, pos]);

  return (
    <motion.div
      ref={ref}
      role="menu"
      aria-label="Change status"
      initial={{ opacity: 0, scale: 0.94, y: -4 }}
      animate={{ opacity: pos ? 1 : 0, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 520, damping: 34 }}
      style={{ position: "fixed", top: pos?.top ?? 0, left: pos?.left ?? 0, transformOrigin: "top" }}
      className="z-50 w-40 rounded-xl border bg-popover p-1 text-popover-foreground shadow-raised"
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") (e.preventDefault(), setIndex((i) => (i + 1) % STATUS_ORDER.length));
        else if (e.key === "ArrowUp") (e.preventDefault(), setIndex((i) => (i + STATUS_ORDER.length - 1) % STATUS_ORDER.length));
        else if (e.key === "Escape") {
          e.preventDefault();
          onClose();
          anchor.focus();
        } else if (e.key === "Tab") onClose();
      }}
    >
      {STATUS_ORDER.map((s, i) => (
        <button
          key={s}
          type="button"
          role="menuitemradio"
          aria-checked={s === value}
          tabIndex={i === index ? 0 : -1}
          onClick={() => {
            onPick(s);
            anchor.focus();
          }}
          className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-start text-[13px] outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
        >
          <span className={cn("size-2 rounded-full", STATUS[s].dot)} />
          <span className="flex-1">{STATUS[s].label}</span>
          {s === value && <CircleCheck className="size-3.5 text-primary" />}
        </button>
      ))}
    </motion.div>
  );
}

export function TaskTable({ tasks: controlled, defaultTasks = [], onChange, filters = true, density = "comfortable", className }: TaskTableProps) {
  const [inner, setInner] = useState(defaultTasks);
  const tasks = controlled ?? inner;
  const update = (id: string, patch: Partial<TaskRow>) => {
    const next = tasks.map((t) => (t.id === id ? { ...t, ...patch } : t));
    setInner(next);
    onChange?.(next);
  };

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TaskStatus | "all">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "due", dir: 1 });
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: tasks.length };
    for (const s of STATUS_ORDER) c[s] = tasks.filter((t) => t.status === s).length;
    return c;
  }, [tasks]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks.filter((t) => (filter === "all" || t.status === filter) && (!q || `${t.title} ${t.project ?? ""} ${t.assignee}`.toLowerCase().includes(q)));
    const val = (t: TaskRow) =>
      sort.key === "title" ? t.title.toLowerCase() : sort.key === "status" ? STATUS_ORDER.indexOf(t.status) : sort.key === "priority" ? PRIORITY[t.priority].rank : t.due;
    return list.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
  }, [tasks, query, filter, sort]);

  const th = (key: SortKey, label: string, className?: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("px-3 py-2 text-start font-medium", className)}>
      <button
        type="button"
        onClick={() => setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "priority" ? -1 : 1 }))}
        className={cn(
          "-mx-1.5 inline-flex h-8 items-center gap-1 rounded-md px-1.5 text-xs transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          sort.key === key && "text-foreground",
        )}
      >
        {label}
        {sort.key === key ? sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ChevronsUpDown className="size-3 opacity-40" />}
      </button>
    </th>
  );

  const menuTask = menu && tasks.find((t) => t.id === menu.id);

  return (
    <div className={cn("w-full rounded-xl border bg-card shadow-card", className)}>
      {filters && (
        <div className="flex flex-wrap items-center gap-2 border-b p-2">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1">
            {(["all", ...STATUS_ORDER] as const).map((s) => {
              const on = filter === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(s)}
                  className={cn(
                    "relative inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    on ? "text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {on && <motion.span layoutId="task-filter-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                  <span className="relative">{s === "all" ? "All" : STATUS[s].label}</span>
                  <span className={cn("relative tabular-nums", on ? "opacity-80" : "opacity-60")}>{counts[s]}</span>
                </button>
              );
            })}
          </div>
          <label className="relative ms-auto block min-w-32 flex-1 sm:max-w-48">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks"
              aria-label="Search tasks"
              className="h-9 w-full rounded-lg border bg-background ps-8 pe-2 text-[13px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </label>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-[13px]">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              <th className="w-10 px-3 py-2"><span className="sr-only">Complete</span></th>
              {th("title", "Task")}
              {th("status", "Status")}
              {th("priority", "Priority", "max-sm:hidden")}
              {th("due", "Due")}
              <th scope="col" className="w-10 px-3 py-2 text-end text-xs font-medium"><span className="sr-only">Assignee</span></th>
            </tr>
          </thead>
          <LayoutGroup>
            <tbody>
              <AnimatePresence initial={false}>
                {rows.map((t) => {
                  const n = dueDays(t.due);
                  const late = t.status !== "done" && n < 0;
                  const soon = t.status !== "done" && n >= 0 && n <= 2;
                  return (
                    <motion.tr
                      key={t.id}
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      className={cn("border-b last:border-0 transition-colors hover:bg-muted/40", density === "compact" ? "h-9" : "h-12")}
                    >
                      <td className="px-3">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={t.status === "done"}
                          aria-label={`Complete ${t.title}`}
                          onClick={() => update(t.id, { status: t.status === "done" ? "todo" : "done" })}
                          className="flex size-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          <CircleCheck className={cn("size-[18px] transition-colors", t.status === "done" ? "fill-success/20 text-success" : "text-muted-foreground/40 hover:text-muted-foreground")} />
                        </button>
                      </td>
                      <td className="max-w-56 px-3">
                        <p className={cn("truncate font-medium", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</p>
                        {t.project && density === "comfortable" && <p className="truncate text-[11px] text-muted-foreground">{t.project}</p>}
                      </td>
                      <td className="px-3">
                        <button
                          type="button"
                          aria-haspopup="menu"
                          aria-expanded={menu?.id === t.id}
                          aria-label={`Status: ${STATUS[t.status].label}. Change status of ${t.title}`}
                          onClick={(e) => setMenu(menu?.id === t.id ? null : { id: t.id, anchor: e.currentTarget })}
                          className={cn(
                            "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-[transform,background-color] active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                            STATUS[t.status].chip,
                          )}
                        >
                          <span className={cn("size-1.5 rounded-full", STATUS[t.status].dot)} />
                          {STATUS[t.status].label}
                        </button>
                      </td>
                      <td className="px-3 max-sm:hidden">
                        <span className={cn("inline-flex items-center gap-1 text-xs", PRIORITY[t.priority].tone)}>
                          <Flag className="size-3" />
                          {PRIORITY[t.priority].label}
                        </span>
                      </td>
                      <td className="px-3">
                        <span className={cn("whitespace-nowrap text-xs tabular-nums", late ? "font-medium text-destructive" : soon ? "font-medium text-warning" : "text-muted-foreground")}>
                          {dueText(t.due)}
                          {late && <span className="ms-1 opacity-80">· {-n}d late</span>}
                        </span>
                      </td>
                      <td className="px-3 text-end">
                        <span title={t.assignee} className="inline-flex size-6 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground">{t.assignee}</span>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </LayoutGroup>
        </table>
        {rows.length === 0 && <p className="px-3 py-10 text-center text-sm text-muted-foreground">No tasks match.</p>}
      </div>

      <AnimatePresence>
        {menu && menuTask && (
          <StatusMenu
            key={menu.id}
            anchor={menu.anchor}
            value={menuTask.status}
            onClose={() => setMenu(null)}
            onPick={(s) => {
              update(menu.id, { status: s });
              setMenu(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
