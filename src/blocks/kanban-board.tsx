// Kanban board: a planning board of columns (Backlog, To do, In progress,
// Done) holding task cards. Drag a card: it lifts with a slight tilt and
// follows the pointer, the other cards part to show a dashed slot where it
// will land, and on release it settles into that slot on a spring. Dragging
// near the board's edge scrolls it. Columns show their count and an optional
// work-in-progress limit that turns amber when exceeded. Each column can add a
// card inline. Cards show a tag, the title, a due date, comments and the
// assignee's initials, with a priority stripe at the inline start.
// Keyboard: focus a card and press Space or Enter to pick it up, arrows move
// it between columns (mirrored in RTL) and up and down within one, Space or
// Enter drops, Escape cancels. Each step is announced in a live region.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { CalendarDays, GripVertical, MessageSquare, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type KanbanCard = {
  id: string;
  title: string;
  tag?: { label: string; tone: 1 | 2 | 3 | 4 | 5 };
  assignee?: string;
  due?: string;
  comments?: number;
  priority?: "low" | "medium" | "high";
};
export type KanbanColumn = { id: string; title: string; limit?: number; tone?: 1 | 2 | 3 | 4 | 5 };
export type KanbanState = Record<string, KanbanCard[]>;

export type KanbanBoardProps = {
  columns?: KanbanColumn[];
  value?: KanbanState;
  defaultValue?: KanbanState;
  onChange?: (state: KanbanState) => void;
  /** Tilt of a lifted card, degrees. */
  tilt?: number;
  /** Settle spring overshoot, 0–100. */
  bounce?: number;
  /** Smaller cards. */
  compact?: boolean;
  /** Column width in px. */
  columnWidth?: number;
  className?: string;
};

export const SAMPLE_COLUMNS: KanbanColumn[] = [
  { id: "backlog", title: "Backlog", tone: 5 },
  { id: "todo", title: "To do", tone: 1 },
  { id: "doing", title: "In progress", limit: 3, tone: 3 },
  { id: "done", title: "Done", tone: 2 },
];
export const SAMPLE_BOARD: KanbanState = {
  backlog: [
    { id: "t1", title: "Quote ceiling grid for Summit office", tag: { label: "Sales", tone: 1 }, assignee: "Maya Chen", due: "Dec 22", comments: 2, priority: "medium" },
    { id: "t2", title: "Recount acoustic panels in aisle 4", tag: { label: "Warehouse", tone: 3 }, assignee: "Leo Park", priority: "low" },
  ],
  todo: [
    { id: "t3", title: "Chase Northwind for INV-2041", tag: { label: "Finance", tone: 4 }, assignee: "Daniel Okafor", due: "Dec 18", comments: 5, priority: "high" },
    { id: "t4", title: "Book truck for Harbor Interiors delivery", tag: { label: "Logistics", tone: 2 }, assignee: "Sara Ahmed", due: "Dec 19", priority: "medium" },
    { id: "t5", title: "Update price list for metal studs", tag: { label: "Sales", tone: 1 }, assignee: "Maya Chen", comments: 1, priority: "low" },
  ],
  doing: [
    { id: "t6", title: "Receive second truck from Gulf Gypsum", tag: { label: "Warehouse", tone: 3 }, assignee: "Leo Park", due: "Today", comments: 3, priority: "high" },
    { id: "t7", title: "Match supplier bill to PO-0458", tag: { label: "Finance", tone: 4 }, assignee: "Daniel Okafor", priority: "medium" },
  ],
  done: [{ id: "t8", title: "Issue goods for Atlas Drywall", tag: { label: "Warehouse", tone: 3 }, assignee: "Sara Ahmed", comments: 4, priority: "medium" }],
};

const initials = (n: string) => n.split(" ").map((w) => w[0]).slice(0, 2).join("");
const PRIORITY = { low: "var(--muted-foreground)", medium: "var(--chart-3)", high: "var(--destructive)" } as const;

function CardBody({ card, compact }: { card: KanbanCard; compact: boolean }) {
  return (
    <>
      {card.priority && <span aria-hidden className="absolute inset-y-2.5 start-0 w-[3px] rounded-e-full" style={{ background: PRIORITY[card.priority] }} />}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {card.tag && !compact && (
            <span
              className="mb-1.5 inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
              style={{ background: `color-mix(in oklab, var(--chart-${card.tag.tone}) 14%, transparent)`, color: `color-mix(in oklab, var(--chart-${card.tag.tone}) 70%, var(--foreground))` }}
            >
              {card.tag.label}
            </span>
          )}
          <p className={cn("font-medium leading-snug", compact ? "text-[13px]" : "text-sm")}>{card.title}</p>
        </div>
        <GripVertical aria-hidden className="-me-1 mt-0.5 size-4 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-muted-foreground" />
      </div>
      {(card.due || card.comments || card.assignee) && (
        <div className={cn("flex items-center gap-3 text-xs text-muted-foreground", compact ? "mt-1.5" : "mt-3")}>
          {card.due && (
            <span className={cn("inline-flex items-center gap-1", card.due === "Today" && "font-medium text-destructive")}>
              <CalendarDays className="size-3.5" /> {card.due}
            </span>
          )}
          {!!card.comments && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <MessageSquare className="size-3.5" /> {card.comments}
            </span>
          )}
          {card.assignee && (
            <span title={card.assignee} className="ms-auto grid size-6 place-items-center rounded-full bg-primary/12 text-[10px] font-semibold text-primary">
              {initials(card.assignee)}
            </span>
          )}
        </div>
      )}
    </>
  );
}

type Drag = { id: string; from: string; w: number; h: number; dx: number; dy: number; to: string; index: number };

export function KanbanBoard({
  columns = SAMPLE_COLUMNS,
  value: controlled,
  defaultValue = SAMPLE_BOARD,
  onChange,
  tilt = 3,
  bounce = 30,
  compact = false,
  columnWidth = 264,
  className,
}: KanbanBoardProps) {
  const [inner, setInner] = useState<KanbanState>(defaultValue);
  const board = controlled ?? inner;
  const commit = (next: KanbanState) => {
    setInner(next);
    onChange?.(next);
  };
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dropping, setDropping] = useState(false);
  const [held, setHeld] = useState<{ id: string; snapshot: KanbanState } | null>(null);
  const [announce, setAnnounce] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bodies = useRef<Record<string, HTMLDivElement | null>>({});
  const slot = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const pending = useRef<{ id: string; from: string; px: number; py: number; pointer: number; el: HTMLElement } | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const raf = useRef(0);
  const moving = useRef(false);
  const uid = useId();
  const spring = { type: "spring" as const, stiffness: 520, damping: 40 - bounce * 0.22 };

  const findCard = (id: string, state = board) => {
    for (const c of columns) {
      const i = (state[c.id] ?? []).findIndex((k) => k.id === id);
      if (i >= 0) return { col: c.id, index: i, card: state[c.id][i] };
    }
    return null;
  };

  /** Column and index under a pointer at client coordinates, ignoring the dragged card. */
  const target = (cx: number, cy: number, id: string) => {
    let best = columns[0].id, dist = Infinity;
    for (const c of columns) {
      const r = bodies.current[c.id]?.getBoundingClientRect();
      if (!r) continue;
      const d = cx < r.left ? r.left - cx : cx > r.right ? cx - r.right : 0;
      if (d < dist) [best, dist] = [c.id, d];
    }
    const list = (board[best] ?? []).filter((k) => k.id !== id);
    let index = list.length;
    for (let i = 0; i < list.length; i++) {
      const r = cardRefs.current[list[i].id]?.getBoundingClientRect();
      if (r && cy < r.top + r.height / 2) {
        index = i;
        break;
      }
    }
    return { to: best, index };
  };

  // Edge auto-scroll while dragging.
  useEffect(() => {
    if (!drag || dropping) return;
    const tick = () => {
      const s = scroller.current;
      if (s) {
        const r = s.getBoundingClientRect();
        const edge = 48;
        const px = pointer.current.x;
        const v = px < r.left + edge ? -(r.left + edge - px) / 4 : px > r.right - edge ? (px - (r.right - edge)) / 4 : 0;
        if (v) {
          s.scrollLeft += v;
          setDrag((d) => (d ? { ...d, ...target(pointer.current.x, pointer.current.y, d.id) } : d));
        }
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
    // target reads the latest board through closure each frame via setDrag; the loop only restarts per drag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag?.id, dropping]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>, id: string, col: string) => {
    if (e.button !== 0 || held || dropping || (e.target as HTMLElement).closest("button,input,textarea")) return;
    pending.current = { id, from: col, px: e.clientX, py: e.clientY, pointer: e.pointerId, el: e.currentTarget };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY };
    const p = pending.current;
    const rootR = root.current?.getBoundingClientRect();
    if (!rootR) return;
    if (p && !drag) {
      if (Math.hypot(e.clientX - p.px, e.clientY - p.py) < 6) return;
      const r = p.el.getBoundingClientRect();
      root.current?.setPointerCapture(p.pointer);
      const dx = p.px - r.left, dy = p.py - r.top;
      x.set(e.clientX - rootR.left - dx);
      y.set(e.clientY - rootR.top - dy);
      setDrag({ id: p.id, from: p.from, w: r.width, h: r.height, dx, dy, ...target(e.clientX, e.clientY, p.id) });
      pending.current = null;
      return;
    }
    if (!drag || dropping) return;
    x.set(e.clientX - rootR.left - drag.dx);
    y.set(e.clientY - rootR.top - drag.dy);
    const t = target(e.clientX, e.clientY, drag.id);
    if (t.to !== drag.to || t.index !== drag.index) setDrag({ ...drag, ...t });
  };
  const onPointerUp = () => {
    pending.current = null;
    if (!drag || dropping) return;
    const rootR = root.current?.getBoundingClientRect();
    const s = slot.current?.getBoundingClientRect();
    setDropping(true);
    const finish = () => {
      const found = findCard(drag.id);
      if (found) {
        const next: KanbanState = Object.fromEntries(columns.map((c) => [c.id, (board[c.id] ?? []).filter((k) => k.id !== drag.id)]));
        next[drag.to] = [...next[drag.to].slice(0, drag.index), found.card, ...next[drag.to].slice(drag.index)];
        commit(next);
      }
      setDrag(null);
      setDropping(false);
    };
    if (rootR && s) {
      animate(x, s.left - rootR.left, spring);
      animate(y, s.top - rootR.top, spring).then(finish);
    } else finish();
  };

  // Keyboard move: the card itself moves in state; Escape restores the snapshot.
  const keyMove = (id: string, dCol: number, dRow: number) => {
    const at = findCard(id);
    if (!at) return;
    const ci = columns.findIndex((c) => c.id === at.col);
    const to = columns[Math.max(0, Math.min(columns.length - 1, ci + dCol))].id;
    const next: KanbanState = { ...board, [at.col]: board[at.col].filter((k) => k.id !== id) };
    const list = next[to] ?? [];
    const index = to === at.col ? Math.max(0, Math.min(list.length, at.index + dRow)) : Math.min(at.index, list.length);
    next[to] = [...list.slice(0, index), at.card, ...list.slice(index)];
    commit(next);
    const col = columns.find((c) => c.id === to)!;
    setAnnounce(`${at.card.title}: ${col.title}, position ${index + 1} of ${next[to].length}.`);
    // Moving to another column remounts the card; keep it held and focused.
    moving.current = true;
    requestAnimationFrame(() => {
      cardRefs.current[id]?.focus();
      moving.current = false;
    });
  };

  const addCard = (col: string) => {
    const title = draft.trim();
    if (title) commit({ ...board, [col]: [...(board[col] ?? []), { id: `${uid}-${Date.now()}`, title, priority: "low" }] });
    setDraft("");
    setAdding(null);
  };

  const dragCard = drag ? findCard(drag.id)?.card : null;
  return (
    <div
      ref={root}
      className={cn("relative w-full select-none", className)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <p className="sr-only" aria-live="assertive">{announce}</p>
      <div ref={scroller} className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {columns.map((col) => {
          const list = (board[col.id] ?? []).filter((k) => !(drag && k.id === drag.id));
          const count = list.length + (drag?.to === col.id ? 1 : 0);
          const over = col.limit !== undefined && count > col.limit;
          return (
            <section key={col.id} aria-label={col.title} className="flex shrink-0 flex-col rounded-2xl bg-muted/60 p-2" style={{ width: columnWidth }}>
              <header className="flex h-9 items-center gap-2 px-1.5">
                <span aria-hidden className="size-2 rounded-full" style={{ background: `var(--chart-${col.tone ?? 1})` }} />
                <h3 className="text-sm font-semibold">{col.title}</h3>
                <motion.span
                  key={count}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  className={cn("rounded-full px-1.5 text-[11px] font-medium leading-5 tabular-nums", over ? "bg-warning/25 text-[color-mix(in_oklab,var(--warning)_55%,var(--foreground))]" : "bg-background text-muted-foreground")}
                  title={col.limit !== undefined ? `Limit ${col.limit}` : undefined}
                >
                  {count}
                  {col.limit !== undefined && `/${col.limit}`}
                </motion.span>
                <button type="button" aria-label={`Add card to ${col.title}`} onClick={() => setAdding(col.id)} className="ms-auto grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <Plus className="size-4" />
                </button>
              </header>
              <div
                ref={(el) => {
                  bodies.current[col.id] = el;
                }}
                className={cn("flex min-h-24 flex-1 flex-col gap-2 rounded-xl p-0.5 transition-colors", drag?.to === col.id && "bg-primary/[0.05]")}
              >
                {list.map((card, i) => (
                  <div key={card.id} className="contents">
                    {drag?.to === col.id && drag.index === i && <Slot ref={slot} height={drag.h} />}
                    <motion.div
                      ref={(el: HTMLDivElement | null) => {
                        cardRefs.current[card.id] = el;
                      }}
                      layout
                      transition={{ layout: spring }}
                      role="button"
                      tabIndex={0}
                      aria-roledescription="Draggable card"
                      aria-pressed={held?.id === card.id}
                      aria-label={`${card.title}${card.assignee ? `, ${card.assignee}` : ""}${card.due ? `, due ${card.due}` : ""}`}
                      onPointerDown={(e) => onPointerDown(e, card.id, col.id)}
                      onKeyDown={(e) => {
                        const isHeld = held?.id === card.id;
                        const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          if (isHeld) {
                            setHeld(null);
                            setAnnounce(`Dropped ${card.title} in ${col.title}.`);
                          } else {
                            setHeld({ id: card.id, snapshot: board });
                            setAnnounce(`Picked up ${card.title}. Use arrow keys to move, Space to drop, Escape to cancel.`);
                          }
                        } else if (isHeld && e.key === "Escape") {
                          commit(held.snapshot);
                          setHeld(null);
                          setAnnounce(`Move cancelled. ${card.title} is back where it was.`);
                          requestAnimationFrame(() => cardRefs.current[card.id]?.focus());
                        } else if (isHeld && e.key.startsWith("Arrow")) {
                          e.preventDefault();
                          const fwd = rtl ? "ArrowLeft" : "ArrowRight";
                          const back = rtl ? "ArrowRight" : "ArrowLeft";
                          if (e.key === fwd) keyMove(card.id, 1, 0);
                          else if (e.key === back) keyMove(card.id, -1, 0);
                          else keyMove(card.id, 0, e.key === "ArrowDown" ? 1 : -1);
                        }
                      }}
                      onBlur={() => {
                        if (held?.id === card.id && !moving.current) setTimeout(() => {
                          if (document.activeElement !== cardRefs.current[card.id]) setHeld(null);
                        }, 0);
                      }}
                      animate={{ scale: held?.id === card.id ? 1.03 : 1, rotate: held?.id === card.id ? -tilt / 2 : 0 }}
                      className={cn(
                        "group relative cursor-grab touch-none rounded-xl border bg-card text-start shadow-card outline-none transition-shadow hover:shadow-raised focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing",
                        compact ? "p-2.5 ps-3" : "p-3 ps-3.5",
                        held?.id === card.id && "shadow-raised ring-2 ring-primary/50",
                      )}
                    >
                      <CardBody card={card} compact={compact} />
                    </motion.div>
                  </div>
                ))}
                {drag?.to === col.id && drag.index >= list.length && <Slot ref={slot} height={drag.h} />}
                {list.length === 0 && drag?.to !== col.id && <p className="grid flex-1 place-items-center rounded-xl border border-dashed py-6 text-xs text-muted-foreground">Drop cards here</p>}
                <AnimatePresence>
                  {adding === col.id && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        addCard(col.id);
                      }}
                      className="overflow-hidden"
                    >
                      <input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => addCard(col.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setDraft("");
                            setAdding(null);
                          }
                        }}
                        placeholder="Task title, then Enter"
                        aria-label={`New card in ${col.title}`}
                        className="h-10 w-full rounded-xl border bg-card px-3 text-sm shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      />
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </section>
          );
        })}
      </div>

      {/* The lifted card follows the pointer above everything. */}
      {drag && dragCard && (
        <motion.div
          aria-hidden
          style={{ x, y, width: drag.w, height: drag.h }}
          initial={{ rotate: 0, scale: 1 }}
          animate={{ rotate: dropping ? 0 : tilt, scale: dropping ? 1 : 1.04 }}
          transition={spring}
          className={cn("pointer-events-none absolute left-0 top-0 z-50 rounded-xl border bg-card shadow-raised", compact ? "p-2.5 ps-3" : "p-3 ps-3.5")}
        >
          <CardBody card={dragCard} compact={compact} />
        </motion.div>
      )}
    </div>
  );
}

function Slot({ height, ref }: { height: number; ref: React.Ref<HTMLDivElement> }) {
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height }}
      transition={{ type: "spring", stiffness: 520, damping: 40 }}
      className="shrink-0 rounded-xl border-2 border-dashed border-primary/35 bg-primary/[0.04]"
    />
  );
}
