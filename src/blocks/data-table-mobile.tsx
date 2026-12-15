// Data table, mobile: the phone layout of a data table, a list of compact
// cards grouped under sticky day headers, with a search field on top. Each
// card swipes sideways to reveal its actions (a long swipe fires the first
// one, the row collapses away if the action removes it) and a tap expands
// the card in place to show its detail lines. The gesture locks to one axis so
// vertical scrolling stays smooth, only one card is open at a time, and the
// actions are logical: leading actions sit at the inline start, so the gesture
// mirrors in RTL.
// Keyboard: each card is a button (Enter/Space expands it); ArrowLeft and
// ArrowRight open a side and Tab reaches the revealed actions; Escape closes.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { Archive, ChevronDown, Inbox, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type MobileAction = { id: string; label: string; icon: ReactNode; tone?: "primary" | "success" | "warning" | "danger" | "neutral"; onAction: () => void };

export type MobileFields<T> = {
  title: (row: T) => ReactNode;
  subtitle?: (row: T) => ReactNode;
  /** Shown at the inline end of the first line (an amount). */
  value?: (row: T) => ReactNode;
  badge?: (row: T) => ReactNode;
  /** Label/value pairs shown when the card is expanded. */
  details?: (row: T) => [string, ReactNode][];
  /** Text searched by the search field. */
  search?: (row: T) => string;
  /** Group heading (a day, a status). */
  group?: (row: T) => string;
};

export type DataTableMobileProps<T> = {
  rows?: T[];
  getRowId?: (row: T) => string;
  fields?: MobileFields<T>;
  leading?: (row: T) => MobileAction[];
  trailing?: (row: T) => MobileAction[];
  fullSwipe?: boolean;
  bounce?: number;
  /** Delay between cards as they ease in, in ms. */
  stagger?: number;
  searchable?: boolean;
  label?: string;
  className?: string;
};

/* ------------------------------------------------------------------ sample data */

export type Invoice = { id: string; customer: string; amount: number; status: "Unpaid" | "Paid" | "Overdue"; day: string; lines: number; due: string };
export const SAMPLE_INVOICES: Invoice[] = [
  { id: "INV-2048", customer: "Northwind Builders", amount: 12480, status: "Unpaid", day: "Today", lines: 6, due: "Dec 30" },
  { id: "INV-2047", customer: "Harbor Interiors", amount: 3215.5, status: "Paid", day: "Today", lines: 3, due: "Dec 28" },
  { id: "INV-2046", customer: "Summit Ceilings", amount: 860, status: "Overdue", day: "Yesterday", lines: 2, due: "Dec 12" },
  { id: "INV-2045", customer: "Atlas Drywall Co.", amount: 5730.25, status: "Unpaid", day: "Yesterday", lines: 9, due: "Dec 29" },
  { id: "INV-2044", customer: "Keystone Renovations", amount: 1490, status: "Paid", day: "Dec 13", lines: 4, due: "Dec 27" },
  { id: "INV-2043", customer: "Ironwood Homes", amount: 22140, status: "Unpaid", day: "Dec 13", lines: 14, due: "Jan 12" },
];
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const BADGE: Record<Invoice["status"], string> = {
  Unpaid: "bg-primary/10 text-primary",
  Paid: "bg-success/12 text-[color-mix(in_oklab,var(--success)_85%,var(--foreground))]",
  Overdue: "bg-destructive/10 text-destructive",
};
const INVOICE_FIELDS: MobileFields<Invoice> = {
  title: (r) => r.customer,
  subtitle: (r) => <span dir="ltr" className="tabular-nums">{r.id} · {r.lines} lines</span>,
  value: (r) => <span dir="ltr" className="tabular-nums">{usd(r.amount)}</span>,
  badge: (r) => <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", BADGE[r.status])}>{r.status}</span>,
  details: (r) => [["Due", r.due], ["Lines", String(r.lines)], ["Balance", r.status === "Paid" ? usd(0) : usd(r.amount)]],
  search: (r) => `${r.customer} ${r.id} ${r.status}`,
  group: (r) => r.day,
};

/* ------------------------------------------------------------------ swipe card */

const TONE: Record<NonNullable<MobileAction["tone"]>, string> = {
  primary: "bg-primary text-primary-foreground",
  success: "bg-success text-primary-foreground",
  warning: "bg-warning text-foreground",
  danger: "bg-destructive text-primary-foreground",
  neutral: "bg-muted-foreground text-background",
};
const ACTION_W = 72;
let closeOpen: (() => void) | null = null;
const resist = (x: number, free: number) => {
  const a = Math.abs(x);
  return a <= free ? x : Math.sign(x) * (free + (a - free) / (1 + (a - free) / 160));
};

function Strip({ side, actions, x, armed, open, onPick }: { side: "left" | "right"; actions: MobileAction[]; x: MotionValue<number>; armed: boolean; open: boolean; onPick: (a: MobileAction) => void }) {
  const width = useTransform(x, (v) => Math.max(0, side === "left" ? v : -v));
  if (!actions.length) return null;
  return (
    <motion.div data-strip={side} inert={!open} aria-hidden={!open} style={{ width }} className={cn("absolute inset-y-0 flex overflow-hidden", side === "left" ? "left-0" : "right-0 flex-row-reverse")}>
      {actions.map((a, i) => (
        <motion.button
          key={a.id}
          type="button"
          layout
          onClick={() => onPick(a)}
          style={{ minWidth: ACTION_W, flexGrow: armed ? (i === 0 ? 1 : 0) : 1, flexBasis: armed && i === 0 ? "100%" : ACTION_W }}
          className={cn("flex shrink-0 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60", TONE[a.tone ?? "neutral"])}
        >
          <motion.span animate={{ scale: armed && i === 0 ? 1.2 : 1 }} transition={{ type: "spring", stiffness: 600, damping: 16 }} className="[&_svg]:size-[18px]">{a.icon}</motion.span>
          {a.label}
        </motion.button>
      ))}
    </motion.div>
  );
}

function SwipeCard({ leading, trailing, fullSwipe, bounce, rtl, children, onTap, label, expanded }: { leading: MobileAction[]; trailing: MobileAction[]; fullSwipe: boolean; bounce: number; rtl: boolean; children: ReactNode; onTap: () => void; label: string; expanded: boolean }) {
  const x = useMotionValue(0);
  const root = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<-1 | 0 | 1>(0);
  const [armed, setArmed] = useState<-1 | 0 | 1>(0);
  const drag = useRef<{ id: number; x: number; y: number; base: number; moving: boolean } | null>(null);
  const dragged = useRef(false);
  const left = rtl ? trailing : leading;
  const right = rtl ? leading : trailing;
  const forSide = (s: number) => (s > 0 ? left : right);
  const spring = { type: "spring" as const, stiffness: 420, damping: 36 - bounce * 0.22 };
  const settle = (s: -1 | 0 | 1) => {
    setSide(s);
    setArmed(0);
    animate(x, s * forSide(s).length * ACTION_W, spring);
  };
  const settleRef = useRef(settle);
  settleRef.current = settle;
  const armAt = () => Math.max(150, (root.current?.clientWidth ?? 320) * 0.55);

  useEffect(() => {
    if (!side) return;
    const close = () => settleRef.current(0);
    if (closeOpen && closeOpen !== close) closeOpen();
    closeOpen = close;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      if (closeOpen === close) closeOpen = null;
      document.removeEventListener("pointerdown", outside);
    };
  }, [side]);

  const fire = (a: MobileAction) => {
    settle(0);
    a.onAction();
  };

  return (
    <div
      ref={root}
      className="relative isolate overflow-hidden rounded-xl bg-muted shadow-card"
      onKeyDown={(e) => {
        // Escape from a revealed action closes the card and returns focus to it.
        if (e.key === "Escape" && side) {
          settle(0);
          root.current?.querySelector<HTMLElement>("[data-swipe-surface]")?.focus();
        }
      }}
    >
      <Strip side="left" actions={left} x={x} armed={armed === 1} open={side === 1} onPick={fire} />
      <Strip side="right" actions={right} x={x} armed={armed === -1} open={side === -1} onPick={fire} />
      <motion.div
        role="button"
        tabIndex={0}
        data-swipe-surface
        aria-label={label}
        aria-expanded={expanded}
        style={{ x, touchAction: "pan-y" }}
        className="relative z-10 rounded-xl border bg-card outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
        onPointerDown={(e) => {
          if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
          dragged.current = false;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, base: x.get(), moving: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (!d.moving) {
            if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) return void (drag.current = null);
            if (Math.abs(dx) < 8) return;
            d.moving = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const raw = d.base + dx;
          const acts = forSide(raw);
          x.set(acts.length ? resist(raw, fullSwipe ? armAt() * 1.2 : acts.length * ACTION_W) : resist(raw, 0) * 0.4);
          setArmed(fullSwipe && acts.length && Math.abs(raw) >= armAt() ? (raw > 0 ? 1 : -1) : 0);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d?.moving) return;
          dragged.current = true;
          const v = x.get();
          const acts = forSide(v);
          if (fullSwipe && acts.length && Math.abs(v) >= armAt()) {
            // A destructive action flies the card out (it is about to go); anything else springs back.
            if (acts[0].tone === "danger") {
              animate(x, Math.sign(v) * (root.current?.clientWidth ?? 400), { duration: 0.16 }).then(() => {
                x.set(0);
                setSide(0);
                setArmed(0);
                acts[0].onAction();
              });
            } else {
              settle(0);
              acts[0].onAction();
            }
            return;
          }
          settle(acts.length && Math.abs(v) > acts.length * ACTION_W * 0.5 ? (v > 0 ? 1 : -1) : 0);
        }}
        onPointerCancel={() => {
          drag.current = null;
          settle(side);
        }}
        onClick={() => {
          if (dragged.current) return void (dragged.current = false);
          if (side) return settle(0);
          onTap();
        }}
        onKeyDown={(e) => {
          // Opening a side moves focus to its first action, so Tab and Enter work right away.
          const reveal = (s: -1 | 1) => {
            settle(s);
            requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-strip="${s > 0 ? "left" : "right"}"] button`)?.focus({ preventScroll: true }));
          };
          if (e.key === "Escape" && side) settle(0);
          else if (e.key === "ArrowRight" && left.length) (side === -1 ? settle(0) : reveal(1));
          else if (e.key === "ArrowLeft" && right.length) (side === 1 ? settle(0) : reveal(-1));
          else if (e.key === "Enter" || e.key === " ") (side ? settle(0) : onTap());
          else return;
          e.preventDefault();
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ list */

export function DataTableMobile<T>({
  rows = SAMPLE_INVOICES as unknown as T[],
  getRowId = (r: T) => String((r as { id?: unknown }).id),
  fields = INVOICE_FIELDS as unknown as MobileFields<T>,
  leading,
  trailing,
  fullSwipe = true,
  bounce = 20,
  stagger = 35,
  searchable = true,
  label = "Invoices",
  className,
}: DataTableMobileProps<T>) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  // With no actions given, cards can still be archived (hidden) so the gesture is never inert.
  const [archived, setArchived] = useState<string[]>([]);
  const trailingFor = trailing ?? (leading ? undefined : (r: T) => [{ id: "archive", label: "Archive", icon: <Archive />, tone: "primary" as const, onAction: () => setArchived((a) => [...a, getRowId(r)]) }]);
  const [rtl, setRtl] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => !archived.includes(getRowId(r))).filter((r) => !q || (fields.search?.(r) ?? "").toLowerCase().includes(q));
    const out = new Map<string, T[]>();
    for (const r of list) {
      const g = fields.group?.(r) ?? "";
      out.set(g, [...(out.get(g) ?? []), r]);
    }
    return [...out.entries()];
    // getRowId is a pure lookup; callers rarely memoise it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, query, fields, archived]);
  const count = groups.reduce((n, [, l]) => n + l.length, 0);
  let index = 0;

  return (
    <div ref={root} className={cn("flex min-h-0 w-full max-w-sm flex-col overflow-hidden rounded-2xl border bg-background", className)}>
      {searchable && (
        <div className="flex items-center gap-2 border-b bg-card/90 p-2.5 backdrop-blur">
          <label className="flex h-10 flex-1 items-center gap-2 rounded-xl bg-muted px-3 focus-within:ring-[3px] focus-within:ring-ring/40">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${label.toLowerCase()}`} aria-label={`Search ${label.toLowerCase()}`} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="-me-1.5 grid size-8 place-items-center rounded-lg text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <X className="size-3.5" />
              </button>
            )}
          </label>
          <span className="w-8 text-end text-xs tabular-nums text-muted-foreground" aria-live="polite">{count}</span>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-3" role="list" aria-label={label}>
        {count === 0 && (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <Inbox className="size-6" /> Nothing matches “{query}”
          </div>
        )}
        {groups.map(([g, list]) => (
          <section key={g} aria-label={g || undefined}>
            {g && <h3 className="sticky top-0 z-20 -mx-2.5 bg-background/85 px-3.5 pb-1.5 pt-3 text-xs font-medium text-muted-foreground backdrop-blur">{g}</h3>}
            <AnimatePresence initial={false}>
              {list.map((row) => {
                const id = getRowId(row);
                const expanded = open === id;
                const i = index++;
                const details = fields.details?.(row) ?? [];
                return (
                  <motion.div
                    key={id}
                    role="listitem"
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: (i * stagger) / 1000, type: "spring", stiffness: 420, damping: 34 } }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0, transition: { duration: 0.22 } }}
                    className="mb-2"
                  >
                    <SwipeCard
                      leading={leading?.(row) ?? []}
                      trailing={trailingFor?.(row) ?? []}
                      fullSwipe={fullSwipe}
                      bounce={bounce}
                      rtl={rtl}
                      expanded={expanded}
                      label={typeof fields.title(row) === "string" ? (fields.title(row) as string) : id}
                      onTap={() => setOpen(expanded ? null : id)}
                    >
                      <div className="flex items-start gap-3 px-3.5 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium">{fields.title(row)}</p>
                            {fields.badge?.(row)}
                          </div>
                          {fields.subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{fields.subtitle(row)}</p>}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {fields.value && <span className="text-sm font-semibold">{fields.value(row)}</span>}
                          {details.length > 0 && (
                            <motion.span animate={{ rotate: expanded ? 180 : 0 }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
                          )}
                        </div>
                      </div>
                      <AnimatePresence initial={false}>
                        {expanded && details.length > 0 && (
                          <motion.dl
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 420, damping: 38 }}
                            className="grid grid-cols-3 gap-2 overflow-hidden px-3.5 text-xs"
                          >
                            {details.map(([k, v]) => (
                              <div key={k} className="mb-3 rounded-lg bg-muted/70 px-2.5 py-2">
                                <dt className="text-muted-foreground">{k}</dt>
                                <dd className="mt-0.5 truncate font-medium tabular-nums">{v}</dd>
                              </div>
                            ))}
                          </motion.dl>
                        )}
                      </AnimatePresence>
                    </SwipeCard>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </section>
        ))}
      </div>
    </div>
  );
}
