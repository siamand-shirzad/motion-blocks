// Date range: a one-month calendar for picking a stay or a reporting window.
// Press a first day, then a last day: the two ends are solid pills that glide
// to each new day (shared layout), and the days between fill in as a soft band
// that washes outward from the start. While only the start is set, hovering or
// focusing a later day previews the range. A third press starts over. Months
// slide in from the side you moved toward, mirrored in RTL.
// Accessibility: each day is a real button with a full date label and
// aria-pressed; arrow keys move between days (roving tabindex), Page Up/Down
// change month, Enter or Space picks.

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type DateRangeValue = { start: Date | null; end: Date | null };

export type DateRangeProps = {
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
  /** First month shown. */
  defaultMonth?: Date;
  weekStartsOn?: "monday" | "sunday";
  /** Height of a day cell in px (width is always 40px). */
  cellSize?: number;
  /** How lively the end pills land, 0 (none) to 100. */
  bounce?: number;
  /** Days before this cannot be picked. */
  minDate?: Date;
  className?: string;
};

const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const same = (a: Date | null, b: Date | null) => !!a && !!b && a.getTime() === b.getTime();
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthLabel = (d: Date) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
const fullLabel = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

export function DateRange({
  value: controlled,
  defaultValue = { start: null, end: null },
  onChange,
  defaultMonth,
  weekStartsOn = "monday",
  cellSize = 40,
  bounce = 30,
  minDate,
  className,
}: DateRangeProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const start = value.start && day0(value.start);
  const end = value.end && day0(value.end);
  const [month, setMonth] = useState(() => {
    const m = defaultMonth ?? start ?? new Date();
    return new Date(m.getFullYear(), m.getMonth(), 1);
  });
  const [slide, setSlide] = useState(0);
  const [hover, setHover] = useState<Date | null>(null);
  const [focus, setFocus] = useState<Date>(() => start ?? new Date(month));
  const gridRef = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [dir, setDir] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setDir(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);
  const min = minDate && day0(minDate);

  const offset = weekStartsOn === "monday" ? (month.getDay() + 6) % 7 : month.getDay();
  const first = addDays(month, -offset);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
  const names = weekStartsOn === "monday" ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  const commit = (next: DateRangeValue) => {
    setInner(next);
    onChange?.(next);
  };
  const pick = (d: Date) => {
    if (min && d < min) return;
    if (!start || end) commit({ start: d, end: null });
    else if (d < start) commit({ start: d, end: start });
    else commit({ start, end: d });
  };
  const goMonth = (delta: number) => {
    setSlide(delta);
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  };

  // The range drawn: the real one, or a preview while choosing the end.
  const lo = start;
  const hi = end ?? (start && hover && hover > start ? hover : null);
  const preview = !end && !!hi;
  const inBand = (d: Date) => !!lo && !!hi && d >= lo && d <= hi;

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const map: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 7, ArrowUp: -7 };
    let next: Date | null = null;
    if (e.key in map) next = addDays(focus, map[e.key]);
    else if (e.key === "PageDown") next = new Date(focus.getFullYear(), focus.getMonth() + 1, focus.getDate());
    else if (e.key === "PageUp") next = new Date(focus.getFullYear(), focus.getMonth() - 1, focus.getDate());
    if (!next) return;
    e.preventDefault();
    setFocus(next);
    if (start && !end) setHover(next);
    if (next.getMonth() !== month.getMonth() || next.getFullYear() !== month.getFullYear()) {
      goMonth(next > month ? 1 : -1);
    }
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>("[data-focus=true]")?.focus());
  };

  const pill = { type: "spring", stiffness: 520, damping: 40 - bounce * 0.24 } as const;
  const focusDay = days.some((d) => same(d, focus)) ? focus : month;

  return (
    <div ref={root} className={cn("inline-flex flex-col gap-2 rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => goMonth(-1)} className="flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ChevronLeft className="size-4 rtl:rotate-180" />
        </button>
        <div className="relative h-5 overflow-hidden text-sm font-semibold" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={month.getTime()}
              initial={{ y: slide * 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -slide * 14, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="block"
            >
              {monthLabel(month)}
            </motion.span>
          </AnimatePresence>
        </div>
        <button type="button" aria-label="Next month" onClick={() => goMonth(1)} className="flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ChevronRight className="size-4 rtl:rotate-180" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground" aria-hidden>
        {names.map((n) => (
          <span key={n} className="w-10">{n}</span>
        ))}
      </div>

      <div className="relative overflow-hidden" style={{ height: weeks * cellSize }} onPointerLeave={() => setHover(null)}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={month.getTime()}
            ref={(el) => {
              if (el) gridRef.current = el;
            }}
            role="group"
            aria-label={monthLabel(month)}
            onKeyDown={onKey}
            initial={{ opacity: 0, x: `${slide * dir * 30}%` }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: `${-slide * dir * 30}%` }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            className="grid grid-cols-7"
          >
            {days.map((d, i) => {
              const outside = d.getMonth() !== month.getMonth();
              const disabled = !!min && d < min;
              const isStart = same(d, lo);
              const isEnd = same(d, hi);
              const band = inBand(d);
              const col = i % 7;
              const capStart = isStart || col === 0;
              const capEnd = isEnd || col === 6;
              const dist = lo ? Math.round((d.getTime() - lo.getTime()) / 864e5) : 0;
              return (
                <div key={d.getTime()} className="relative flex items-center justify-center" style={{ height: cellSize }}>
                  {band && !(isStart && isEnd) && (
                    <motion.span
                      aria-hidden
                      initial={{ opacity: 0, scaleX: 0.4 }}
                      animate={{ opacity: 1, scaleX: 1 }}
                      transition={{ duration: 0.22, delay: preview ? 0 : Math.min(dist, 14) * 0.018 }}
                      className={cn(
                        "absolute inset-y-1",
                        preview ? "bg-primary/8" : "bg-primary/14",
                        capStart ? "start-1 rounded-s-full" : "start-0",
                        capEnd ? "end-1 rounded-e-full" : "end-0",
                      )}
                    />
                  )}
                  {(isStart || (isEnd && !preview)) && (
                    <motion.span
                      aria-hidden
                      layoutId={`${uid}-${isStart ? "start" : "end"}`}
                      transition={pill}
                      className="absolute inset-y-1 inset-x-1 rounded-full bg-primary shadow-card"
                    />
                  )}
                  {isEnd && preview && <span aria-hidden className="absolute inset-y-1 inset-x-1 rounded-full border-2 border-dashed border-primary/60" />}
                  <button
                    type="button"
                    data-focus={same(d, focusDay)}
                    tabIndex={same(d, focusDay) ? 0 : -1}
                    disabled={disabled}
                    aria-label={fullLabel(d)}
                    aria-pressed={isStart || (isEnd && !preview) || (band && !preview)}
                    onClick={() => {
                      setFocus(d);
                      pick(d);
                    }}
                    onPointerEnter={() => setHover(d)}
                    onFocus={() => {
                      if (start && !end) setHover(d);
                    }}
                    className={cn(
                      "relative z-10 flex h-full w-10 items-center justify-center rounded-full text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-30",
                      isStart || (isEnd && !preview) ? "font-semibold text-primary-foreground" : band ? "text-foreground" : outside ? "text-muted-foreground/50" : "text-foreground",
                      !(isStart || isEnd) && !band && "hover:bg-muted",
                      same(d, day0(new Date())) && !(isStart || isEnd) && "underline decoration-primary decoration-2 underline-offset-4",
                    )}
                  >
                    {d.getDate()}
                  </button>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
