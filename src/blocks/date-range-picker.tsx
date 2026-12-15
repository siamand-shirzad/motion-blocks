// Date range picker: one field for a start and end day, opening a popover
// with quick ranges on the side (Last 7 days, This month, Last quarter…) and
// one or two month grids. Press a first day, then a second (in either order);
// while choosing, the band previews the range under the pointer or the
// keyboard focus. The band's ends are rounded caps and the length shows in
// the footer ("12 days"). Nothing changes until Apply; Cancel or Escape keeps
// the old range. Values are plain "YYYY-MM-DD" strings; labels use en-US.
// Keyboard: the day grid uses arrows (mirrored in RTL), PageUp/PageDown for
// months and Enter to pick; Tab reaches the presets and footer. The popover is
// fixed-positioned so scroll containers never clip it, and falls back to one
// month when the window is narrow.

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type DateRange = { start: string; end: string };

export type DateRangePickerProps = {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (range: DateRange | null) => void;
  /** Months shown side by side when there is room. */
  months?: 1 | 2;
  presets?: boolean;
  weekStartsOn?: 0 | 1;
  /** Spring overshoot of the band caps, 0–100. */
  bounce?: number;
  label?: string;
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
const monthEnd = (s: string) => addDays(addMonths(monthStart(s), 1), -1);
const todayIso = () => {
  const n = new Date();
  return toIso(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
};
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => fromIso(s).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const weekday = (s: string) => fromIso(s).getUTCDay();
const span = (r: DateRange) => Math.round((fromIso(r.end).getTime() - fromIso(r.start).getTime()) / 86400000) + 1;
const order = (a: string, b: string): DateRange => (a <= b ? { start: a, end: b } : { start: b, end: a });

function label(r: DateRange | null) {
  if (!r) return "Any time";
  const sameYear = r.start.slice(0, 4) === r.end.slice(0, 4);
  if (r.start === r.end) return fmt(r.start, { month: "short", day: "numeric", year: "numeric" });
  return `${fmt(r.start, { month: "short", day: "numeric", year: sameYear ? undefined : "numeric" })} – ${fmt(r.end, { month: "short", day: "numeric", year: "numeric" })}`;
}

function presetList(today: string): [string, DateRange][] {
  const q = Math.floor((Number(today.slice(5, 7)) - 1) / 3);
  const qStart = `${today.slice(0, 4)}-${String(q * 3 + 1).padStart(2, "0")}-01`;
  const lastQ = addMonths(qStart, -3);
  return [
    ["Today", { start: today, end: today }],
    ["Last 7 days", { start: addDays(today, -6), end: today }],
    ["Last 30 days", { start: addDays(today, -29), end: today }],
    ["This month", { start: monthStart(today), end: today }],
    ["Last month", { start: addMonths(monthStart(today), -1), end: addDays(monthStart(today), -1) }],
    ["Last quarter", { start: lastQ, end: addDays(qStart, -1) }],
    ["Year to date", { start: `${today.slice(0, 4)}-01-01`, end: today }],
  ];
}

export function DateRangePicker({
  value: controlled,
  defaultValue = null,
  onChange,
  months = 2,
  presets = true,
  weekStartsOn = 0,
  bounce = 25,
  label: fieldLabel = "Report period",
  className,
}: DateRangePickerProps) {
  const [inner, setInner] = useState<DateRange | null>(defaultValue);
  const value = controlled !== undefined ? controlled : inner;
  const today = todayIso();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | null>(value);
  const [anchor, setAnchor] = useState<string | null>(null); // first click waiting for the second
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState(value?.end ?? today);
  const [month, setMonth] = useState(monthStart(value?.start ?? today));
  const [dir, setDir] = useState(0);
  const [count, setCount] = useState(months);
  const [pos, setPos] = useState<CSSProperties>({});
  const [rtl, setRtl] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const fromKeys = useRef(false);
  const id = useId();
  const spring = { type: "spring" as const, stiffness: 500, damping: 36 - bounce * 0.2 };

  useLayoutEffect(() => {
    if (!open || !trigger.current || !pop.current) return;
    const r = trigger.current.getBoundingClientRect();
    const isRtl = getComputedStyle(trigger.current).direction === "rtl";
    setRtl(isRtl);
    const h = pop.current.offsetHeight, w = pop.current.offsetWidth;
    const below = r.bottom + 8 + h <= window.innerHeight - 8 || r.top < h + 16;
    setPos({ left: Math.min(Math.max(8, isRtl ? r.right - w : r.left), window.innerWidth - w - 8), top: below ? r.bottom + 8 : Math.max(8, r.top - 8 - h), transformOrigin: below ? "top" : "bottom" });
  }, [open, count]);

  useEffect(() => {
    if (!open) return;
    setCount(window.innerWidth < 720 ? 1 : months);
    const outside = (e: Event) => {
      if (!pop.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (!pop.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, months]);

  useEffect(() => {
    if (!open || !fromKeys.current) return;
    fromKeys.current = false;
    pop.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, month, open]);

  const openPicker = () => {
    setDraft(value);
    setAnchor(null);
    setFocus(value?.end ?? today);
    setMonth(monthStart(count === 2 && value ? addMonths(value.end, -1) : value?.start ?? today));
    setOpen(true);
    requestAnimationFrame(() => pop.current?.querySelector<HTMLElement>("[role=gridcell][tabindex='0']")?.focus());
  };
  const close = (apply: boolean) => {
    if (apply) {
      setInner(draft);
      onChange?.(draft);
    }
    setOpen(false);
    trigger.current?.focus();
  };
  const pickDay = (d: string) => {
    if (!anchor) {
      setAnchor(d);
      setDraft({ start: d, end: d });
    } else {
      setDraft(order(anchor, d));
      setAnchor(null);
    }
  };
  const shift = (n: number) => {
    setDir(n);
    setMonth((m) => addMonths(m, n));
  };

  // The band shown: a live preview while the second end is still being chosen.
  const band = anchor && (hover ?? focus) ? order(anchor, hover ?? focus) : draft;
  const shown = Array.from({ length: count }, (_, i) => addMonths(month, i));

  const grid = (m: string, gi: number) => {
    const first = monthStart(m);
    const lead = (weekday(first) - weekStartsOn + 7) % 7;
    const days = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
    return (
      <div key={m} className="w-[17.5rem]">
        <p className="mb-1 flex h-10 items-center justify-center text-sm font-semibold" aria-live={gi === 0 ? "polite" : undefined}>{fmt(m, { month: "long", year: "numeric" })}</p>
        <div className="grid grid-cols-7">
          {days.slice(0, 7).map((d) => (
            <span key={d} aria-hidden className="grid h-7 place-items-center text-[11px] font-medium text-muted-foreground">{fmt(d, { weekday: "narrow" })}</span>
          ))}
        </div>
        <div role="grid" aria-label={fmt(m, { month: "long", year: "numeric" })} className="grid grid-cols-7 gap-y-0.5" onPointerLeave={() => setHover(null)}>
          {days.map((d) => {
            const out = d < first || d > monthEnd(m);
            if (out) return <span key={d} aria-hidden className="h-10" />;
            const inBand = !!band && d >= band.start && d <= band.end;
            const isStart = band?.start === d, isEnd = band?.end === d;
            const rowStart = weekday(d) === weekStartsOn || d === first, rowEnd = (weekday(d) - weekStartsOn + 7) % 7 === 6 || d === monthEnd(m);
            return (
              <div key={d} className="relative h-10">
                {inBand && (
                  <span
                    aria-hidden
                    className={cn("absolute inset-y-0.5 inset-x-0 bg-primary/12", (isStart || rowStart) && "ms-0.5 rounded-s-full", (isEnd || rowEnd) && "me-0.5 rounded-e-full", anchor && "bg-primary/8")}
                  />
                )}
                <button
                  type="button"
                  role="gridcell"
                  data-day={d}
                  tabIndex={d === focus ? 0 : -1}
                  aria-selected={inBand}
                  aria-current={d === today ? "date" : undefined}
                  aria-label={fmt(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                  onClick={() => pickDay(d)}
                  onPointerEnter={() => setHover(d)}
                  onFocus={() => setFocus(d)}
                  className={cn("relative grid size-10 place-items-center rounded-full text-sm tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", !(isStart || isEnd) && "hover:bg-muted")}
                >
                  {(isStart || isEnd) && <motion.span layoutId={`${id}-${isStart ? "s" : "e"}`} transition={spring} className="absolute inset-0.5 rounded-full bg-primary" />}
                  <span className={cn("relative", (isStart || isEnd) && "font-semibold text-primary-foreground", d === today && !(isStart || isEnd) && "font-semibold text-primary")}>{Number(d.slice(8))}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const presetsList = presetList(today);
  return (
    <div className={cn("flex w-72 flex-col gap-1.5", className)}>
      <span id={`${id}-label`} className="text-xs font-medium text-muted-foreground">{fieldLabel}</span>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? close(false) : openPicker())}
        className={cn("flex h-11 w-full items-center gap-2.5 rounded-xl border bg-card px-3 text-start text-sm shadow-card outline-none transition-[border-color,box-shadow] hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50", open && "border-ring ring-[3px] ring-ring/30")}
      >
        <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span id={`${id}-value`} className={cn("flex-1 truncate tabular-nums", value ? "font-medium" : "text-muted-foreground")}>{label(value)}</span>
        {value && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">{span(value)}d</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={pop}
            role="dialog"
            aria-label={`Choose ${fieldLabel.toLowerCase()}`}
            style={{ position: "fixed", ...pos }}
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 38 }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                close(false);
              }
            }}
            className="z-50 flex max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-raised sm:flex-row"
          >
            {presets && (
              <div className="flex gap-1 overflow-x-auto border-b p-2 sm:w-36 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-e">
                {presetsList.map(([name, r]) => {
                  const on = draft?.start === r.start && draft?.end === r.end;
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setDraft(r);
                        setAnchor(null);
                        setDir(r.start < month ? -1 : 1);
                        setMonth(monthStart(count === 2 ? addMonths(r.end, -1) : r.start));
                        setFocus(r.end);
                      }}
                      className={cn("relative h-9 shrink-0 whitespace-nowrap rounded-lg px-2.5 text-start text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
                    >
                      {on && <motion.span layoutId={`${id}-preset`} className="absolute inset-0 rounded-lg bg-primary/10" transition={{ type: "spring", stiffness: 600, damping: 40 }} />}
                      <span className="relative">{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="p-3">
              <div className="relative">
                <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="absolute start-0 top-0 z-10 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <ChevronLeft className="size-4 rtl:rotate-180" />
                </button>
                <button type="button" aria-label="Next month" onClick={() => shift(1)} className="absolute end-0 top-0 z-10 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <ChevronRight className="size-4 rtl:rotate-180" />
                </button>
                <div className="overflow-hidden">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div
                      key={month}
                      initial={{ x: `${dir * (rtl ? -30 : 30)}%`, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      exit={{ x: `${dir * (rtl ? 30 : -30)}%`, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 420, damping: 40 }}
                      className="flex gap-5"
                      onKeyDown={(e) => {
                        const r = rtl ? -1 : 1;
                        const k: Record<string, number | [number]> = { ArrowRight: r, ArrowLeft: -r, ArrowDown: 7, ArrowUp: -7, PageDown: [1], PageUp: [-1] };
                        const step = k[e.key];
                        if (step === undefined) return;
                        e.preventDefault();
                        const next = Array.isArray(step) ? addMonths(focus, step[0] * (e.shiftKey ? 12 : 1)) : addDays(focus, step);
                        fromKeys.current = true;
                        const last = addMonths(month, count - 1);
                        if (next < month || next > monthEnd(last)) {
                          setDir(next < month ? -1 : 1);
                          setMonth(monthStart(next < month ? next : addMonths(next, -(count - 1))));
                        }
                        setFocus(next);
                        if (anchor) setHover(null);
                      }}
                    >
                      {shown.map((m, i) => grid(m, i))}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 border-t pt-3">
                <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground tabular-nums">
                  {anchor ? "Pick the other end" : draft ? <><span className="font-medium text-foreground">{label(draft)}</span> · {span(draft)} {span(draft) === 1 ? "day" : "days"}</> : "Pick a start day"}
                </p>
                <button type="button" onClick={() => close(false)} className="h-9 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Cancel</button>
                <button type="button" disabled={!draft || !!anchor} onClick={() => close(true)} className="h-9 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-card transition-opacity disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Apply</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
