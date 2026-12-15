// Month calendar: a full month of a business calendar (deliveries, payments
// due, meetings, holidays) with an agenda beside it. Each day shows its
// events as tinted chips, up to `maxChips`, then "+N more". Press a day and
// the selection ring glides to it while the agenda lists that day's events in
// time order; "Add" drops a new event in. Months slide in from the side you
// moved toward (mirrored in RTL); "Today" jumps back. The agenda sits beside
// the grid in a wide container and under it in a narrow one.
// Keyboard: the grid has one tab stop; arrows move a day or a week,
// PageUp/PageDown change month, Home/End go to the week's ends, Enter or
// Space selects. Dates are plain "YYYY-MM-DD" strings, labels en-US.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Truck, Users, Wallet, PartyPopper } from "lucide-react";

import { cn } from "@/lib/cn";

export type CalendarEvent = { id: string; date: string; title: string; time?: string; kind: "delivery" | "payment" | "meeting" | "holiday" };

export type MonthCalendarProps = {
  events?: CalendarEvent[];
  onEventsChange?: (events: CalendarEvent[]) => void;
  defaultDate?: string;
  weekStartsOn?: 0 | 1;
  /** Chips per day before "+N more". */
  maxChips?: number;
  /** Tint weekends. */
  shadeWeekends?: boolean;
  agenda?: boolean;
  bounce?: number;
  className?: string;
};

const toIso = (d: Date) => d.toISOString().slice(0, 10);
const fromIso = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => toIso(new Date(fromIso(s).getTime() + n * 86400000));
const addMonths = (s: string, n: number) => {
  const d = fromIso(s);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  return toIso(new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))));
};
const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
const todayIso = () => {
  const n = new Date();
  return toIso(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
};
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => fromIso(s).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const weekday = (s: string) => fromIso(s).getUTCDay();

const KIND = {
  delivery: { tone: "var(--chart-2)", icon: Truck, label: "Delivery" },
  payment: { tone: "var(--chart-4)", icon: Wallet, label: "Payment due" },
  meeting: { tone: "var(--chart-1)", icon: Users, label: "Meeting" },
  holiday: { tone: "var(--chart-3)", icon: PartyPopper, label: "Holiday" },
} as const;

/** Sample events placed around today so the demo is never empty. */
export function sampleEvents(today = todayIso()): CalendarEvent[] {
  const at = (n: number) => addDays(today, n);
  return [
    { id: "e1", date: at(0), title: "Harbor Interiors delivery", time: "09:30", kind: "delivery" },
    { id: "e2", date: at(0), title: "Sales stand-up", time: "08:45", kind: "meeting" },
    { id: "e3", date: at(0), title: "INV-2041 due", kind: "payment" },
    { id: "e4", date: at(1), title: "Gulf Gypsum truck", time: "11:00", kind: "delivery" },
    { id: "e5", date: at(2), title: "Supplier review", time: "14:00", kind: "meeting" },
    { id: "e6", date: at(4), title: "Summit Ceilings payment", kind: "payment" },
    { id: "e7", date: at(-3), title: "Atlas Drywall pickup", time: "10:15", kind: "delivery" },
    { id: "e8", date: at(-6), title: "Quarterly stock count", time: "07:00", kind: "meeting" },
    { id: "e9", date: at(7), title: "Warehouse closed", kind: "holiday" },
    { id: "e10", date: at(9), title: "Ironwood Homes delivery", time: "13:30", kind: "delivery" },
    { id: "e11", date: at(9), title: "Pacific Metal bill due", kind: "payment" },
    { id: "e12", date: at(-10), title: "Price list review", time: "16:00", kind: "meeting" },
  ];
}

export function MonthCalendar({
  events: eventsProp,
  onEventsChange,
  defaultDate,
  weekStartsOn = 0,
  maxChips = 2,
  shadeWeekends = true,
  agenda = true,
  bounce = 25,
  className,
}: MonthCalendarProps) {
  const today = todayIso();
  const [inner, setInner] = useState<CalendarEvent[]>(() => eventsProp ?? sampleEvents(today));
  useEffect(() => {
    if (eventsProp) setInner(eventsProp);
  }, [eventsProp]);
  const events = inner;
  const [selected, setSelected] = useState(defaultDate ?? today);
  const [focus, setFocus] = useState(defaultDate ?? today);
  const [month, setMonth] = useState(monthStart(defaultDate ?? today));
  const [dir, setDir] = useState(0);
  const [rtl, setRtl] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const fromKeys = useRef(false);
  const id = useId();
  const spring = { type: "spring" as const, stiffness: 480, damping: 38 - bounce * 0.2 };

  useEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  useEffect(() => {
    if (!fromKeys.current) return;
    fromKeys.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, month]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    for (const list of m.values()) list.sort((a, b) => (a.time ?? "00").localeCompare(b.time ?? "00"));
    return m;
  }, [events]);

  const lead = (weekday(month) - weekStartsOn + 7) % 7;
  const daysInMonth = Number(addDays(addMonths(month, 1), -1).slice(8));
  const weeks = Math.ceil((lead + daysInMonth) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(month, i - lead));

  const go = (n: number) => {
    setDir(n);
    setMonth((m) => addMonths(m, n));
  };
  const select = (d: string) => {
    setSelected(d);
    setFocus(d);
    if (monthStart(d) !== month) {
      setDir(d > month ? 1 : -1);
      setMonth(monthStart(d));
    }
  };
  const addEvent = () => {
    const next = [...events, { id: `${id}-${Date.now()}`, date: selected, title: "New customer visit", time: "12:00", kind: "meeting" as const }];
    setInner(next);
    onEventsChange?.(next);
  };
  const dayEvents = byDay.get(selected) ?? [];

  return (
    <div ref={root} className={cn("@container w-full", className)}>
      <div className={cn("flex flex-col gap-3", agenda && "@3xl:flex-row")}>
        <section aria-label="Month" className="min-w-0 flex-1 overflow-hidden rounded-2xl border bg-card shadow-card">
          <header className="flex items-center gap-1 border-b px-3 py-1.5">
            <div className="relative h-7 min-w-0 flex-1 overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.h3 key={month} aria-live="polite" initial={{ y: dir * 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -dir * 16, opacity: 0 }} transition={{ duration: 0.2 }} className="text-base font-semibold leading-7">
                  {fmt(month, { month: "long" })} <span className="font-normal text-muted-foreground">{fmt(month, { year: "numeric" })}</span>
                </motion.h3>
              </AnimatePresence>
            </div>
            <button type="button" onClick={() => select(today)} className="h-9 rounded-lg border px-3 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Today</button>
            <button type="button" aria-label="Previous month" onClick={() => go(-1)} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <ChevronLeft className="size-4 rtl:rotate-180" />
            </button>
            <button type="button" aria-label="Next month" onClick={() => go(1)} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <ChevronRight className="size-4 rtl:rotate-180" />
            </button>
          </header>
          <div className="grid grid-cols-7 border-b bg-muted/40">
            {days.slice(0, 7).map((d) => (
              <span key={d} aria-hidden className="py-1.5 text-center text-[11px] font-medium text-muted-foreground">{fmt(d, { weekday: "short" })}</span>
            ))}
          </div>
          <div className="overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={month}
                ref={(el: HTMLDivElement | null) => {
                  // The exiting grid unmounts later; never let it clear the ref to the live one.
                  if (el) grid.current = el;
                }}
                role="grid"
                aria-label={fmt(month, { month: "long", year: "numeric" })}
                initial={{ x: `${dir * (rtl ? -24 : 24)}%`, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: `${dir * (rtl ? 24 : -24)}%`, opacity: 0 }}
                transition={{ type: "spring", stiffness: 380, damping: 40 }}
                className="grid grid-cols-7"
                onKeyDown={(e) => {
                  const r = rtl ? -1 : 1;
                  const pos = (weekday(focus) - weekStartsOn + 7) % 7;
                  const map: Record<string, string> = {
                    ArrowRight: addDays(focus, r), ArrowLeft: addDays(focus, -r), ArrowDown: addDays(focus, 7), ArrowUp: addDays(focus, -7),
                    PageDown: addMonths(focus, 1), PageUp: addMonths(focus, -1), Home: addDays(focus, -pos), End: addDays(focus, 6 - pos),
                  };
                  const next = map[e.key];
                  if (!next) return;
                  e.preventDefault();
                  fromKeys.current = true;
                  if (monthStart(next) !== month) {
                    setDir(next > focus ? 1 : -1);
                    setMonth(monthStart(next));
                  }
                  setFocus(next);
                }}
              >
                {days.map((d, i) => {
                  const out = monthStart(d) !== month;
                  const list = byDay.get(d) ?? [];
                  const sel = d === selected;
                  const weekend = weekday(d) === 0 || weekday(d) === 6;
                  return (
                    <button
                      key={d}
                      type="button"
                      role="gridcell"
                      data-day={d}
                      tabIndex={d === focus ? 0 : -1}
                      aria-selected={sel}
                      aria-current={d === today ? "date" : undefined}
                      aria-label={`${fmt(d, { weekday: "long", month: "long", day: "numeric" })}${list.length ? `, ${list.length} ${list.length === 1 ? "event" : "events"}` : ""}`}
                      onClick={() => select(d)}
                      onFocus={() => setFocus(d)}
                      className={cn(
                        "relative flex h-[3.75rem] min-w-0 flex-col items-stretch gap-0.5 overflow-hidden border-border p-1 text-start outline-none transition-colors focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 @5xl:h-[5.5rem] @5xl:p-1.5",
                        i % 7 !== 6 && "border-e",
                        i < days.length - 7 && "border-b",
                        shadeWeekends && weekend && "bg-muted/35",
                        !sel && "hover:bg-accent/40",
                      )}
                    >
                      {sel && <motion.span layoutId={`${id}-sel`} transition={spring} className="pointer-events-none absolute inset-0.5 rounded-lg bg-primary/[0.07] ring-2 ring-primary/60" />}
                      <span className={cn("relative grid size-5 shrink-0 place-items-center rounded-full text-[11px] tabular-nums", d === today ? "bg-primary font-semibold text-primary-foreground" : out ? "text-muted-foreground/50" : "font-medium")}>{Number(d.slice(8))}</span>
                      {list.slice(0, maxChips).map((ev) => (
                        <span
                          key={ev.id}
                          className={cn("relative hidden shrink-0 truncate rounded px-1 text-[10px] font-medium leading-[14px] @md:block", out && "opacity-50")}
                          style={{ background: `color-mix(in oklab, ${KIND[ev.kind].tone} 15%, transparent)`, color: `color-mix(in oklab, ${KIND[ev.kind].tone} 72%, var(--foreground))` }}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {list.length > 0 && (
                        <span className="relative flex gap-0.5 @md:hidden" aria-hidden>
                          {list.slice(0, 3).map((ev) => <span key={ev.id} className="size-1.5 rounded-full" style={{ background: KIND[ev.kind].tone }} />)}
                        </span>
                      )}
                      {list.length > maxChips && <span className="relative hidden px-1 text-[10px] text-muted-foreground @md:block">+{list.length - maxChips} more</span>}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {agenda && (
          <aside aria-label="Agenda" className="flex flex-col rounded-2xl border bg-card p-3 shadow-card @3xl:w-64">
            <div className="mb-2 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p key={selected} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="truncate text-sm font-semibold">
                    {selected === today ? "Today" : fmt(selected, { weekday: "long" })}
                    <span className="block text-xs font-normal text-muted-foreground">{fmt(selected, { month: "long", day: "numeric", year: "numeric" })}</span>
                  </motion.p>
                </AnimatePresence>
              </div>
              <button type="button" onClick={addEvent} className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <Plus className="size-3.5" /> Add
              </button>
            </div>
            <ul className="flex flex-col gap-1.5" aria-live="polite">
              <AnimatePresence mode="popLayout" initial={false}>
                {dayEvents.map((ev, i) => {
                  const k = KIND[ev.kind];
                  const Icon = k.icon;
                  return (
                    <motion.li
                      key={`${selected}-${ev.id}`}
                      layout
                      initial={{ opacity: 0, x: rtl ? -12 : 12 }}
                      animate={{ opacity: 1, x: 0, transition: { delay: i * 0.04, ...spring } }}
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      className="flex items-center gap-2.5 rounded-xl border p-2"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${k.tone} 15%, transparent)`, color: `color-mix(in oklab, ${k.tone} 72%, var(--foreground))` }}>
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{ev.title}</span>
                        <span className="block text-xs text-muted-foreground">{ev.time ? <span dir="ltr" className="tabular-nums">{ev.time}</span> : "All day"} · {k.label}</span>
                      </span>
                    </motion.li>
                  );
                })}
                {dayEvents.length === 0 && (
                  <motion.li key={`${selected}-empty`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed py-6 text-xs text-muted-foreground">
                    <CalendarDays className="size-5" /> Nothing scheduled
                  </motion.li>
                )}
              </AnimatePresence>
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}
