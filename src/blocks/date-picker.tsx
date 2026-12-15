// Date picker: a field-style button that opens a month calendar in a popover.
// Months slide in from the side you moved toward (mirrored in RTL), the
// selected day's filled circle glides to the next day you pick, today has a
// dot, and days outside min/max are struck out. Quick presets (Today,
// Tomorrow, Next Monday, In 2 weeks) sit under the grid. Values are plain
// "YYYY-MM-DD" strings, so there are no time-zone surprises; labels use
// Intl in en-US.
// Keyboard: the grid follows the ARIA date-grid pattern: arrows move a day or
// a week (mirrored in RTL), PageUp/PageDown change month (with Shift, year),
// Home/End go to the week's ends, Enter picks, Escape closes and returns focus
// to the field. The popover is fixed-positioned so scroll containers never
// clip it, flips above the field when needed, and closes on outside press.

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type DatePickerProps = {
  /** "YYYY-MM-DD" or null. */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  min?: string;
  max?: string;
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn?: 0 | 1;
  presets?: boolean;
  /** Spring overshoot of the selection, 0–100. */
  bounce?: number;
  label?: string;
  placeholder?: string;
  className?: string;
};

/* ---------- plain-day helpers (UTC under the hood, so no DST drift) ---------- */
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const fromIso = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => toIso(new Date(fromIso(s).getTime() + n * 86400000));
const addMonths = (s: string, n: number) => {
  const d = fromIso(s);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last))));
};
const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
const todayIso = () => {
  const n = new Date();
  return toIso(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
};
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => fromIso(s).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const weekday = (s: string) => fromIso(s).getUTCDay();

function monthDays(month: string, weekStartsOn: number) {
  const first = monthStart(month);
  const lead = (weekday(first) - weekStartsOn + 7) % 7;
  const start = addDays(first, -lead);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function DatePicker({
  value: controlled,
  defaultValue = null,
  onChange,
  min,
  max,
  weekStartsOn = 0,
  presets = true,
  bounce = 30,
  label = "Due date",
  placeholder = "Pick a date",
  className,
}: DatePickerProps) {
  const [inner, setInner] = useState<string | null>(defaultValue);
  const value = controlled !== undefined ? controlled : inner;
  const [open, setOpen] = useState(false);
  const today = todayIso();
  const [focus, setFocus] = useState(value ?? today);
  const [month, setMonth] = useState(monthStart(value ?? today));
  const [dir, setDir] = useState(0);
  const [pos, setPos] = useState<CSSProperties>({});
  const [rtl, setRtl] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const id = useId();
  const spring = { type: "spring" as const, stiffness: 520, damping: 34 - bounce * 0.2 };

  const disabled = (d: string) => (!!min && d < min) || (!!max && d > max);
  const pick = (d: string | null) => {
    if (d && disabled(d)) return;
    setInner(d);
    onChange?.(d);
    setOpen(false);
    trigger.current?.focus();
  };
  const goMonth = (n: number) => {
    setDir(n);
    setMonth((m) => addMonths(m, n));
  };
  const fromKeys = useRef(false);
  const moveFocus = (d: string) => {
    fromKeys.current = true;
    if (monthStart(d) !== month) {
      setDir(d > month ? 1 : -1);
      setMonth(monthStart(d));
    }
    setFocus(d);
  };

  // Position under (or above) the trigger before paint.
  useLayoutEffect(() => {
    if (!open || !trigger.current || !pop.current) return;
    const r = trigger.current.getBoundingClientRect();
    const h = pop.current.offsetHeight, w = pop.current.offsetWidth;
    const isRtl = getComputedStyle(trigger.current).direction === "rtl";
    setRtl(isRtl);
    const below = r.bottom + 8 + h <= window.innerHeight - 8 || r.top < h + 16;
    const left = Math.min(Math.max(8, isRtl ? r.right - w : r.left), window.innerWidth - w - 8);
    setPos({ left, top: below ? r.bottom + 8 : r.top - 8 - h, transformOrigin: below ? "top" : "bottom" });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setFocus(value ?? today);
    setMonth(monthStart(value ?? today));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus());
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
    // Re-seed focus only when opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep DOM focus on the focused day as it moves.
  useEffect(() => {
    if (!open || !fromKeys.current) return;
    fromKeys.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, month, open]);

  const days = monthDays(month, weekStartsOn);
  const heads = Array.from({ length: 7 }, (_, i) => days[i]);
  const nextMonday = addDays(today, ((8 - weekday(today)) % 7) || 7);
  const PRESETS: [string, string][] = [["Today", today], ["Tomorrow", addDays(today, 1)], ["Next Mon", nextMonday], ["In 2 weeks", addDays(today, 14)]];

  return (
    <div className={cn("flex w-64 flex-col gap-1.5", className)}>
      <span id={`${id}-label`} className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="relative flex">
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-labelledby={`${id}-label ${id}-value`}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "flex h-11 w-full items-center gap-2.5 rounded-xl border bg-card px-3 text-start text-sm shadow-card outline-none transition-[border-color,box-shadow] hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50",
            open && "border-ring ring-[3px] ring-ring/30",
          )}
        >
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span id={`${id}-value`} className={cn("flex-1 truncate", value ? "font-medium" : "text-muted-foreground")}>
            {value ? fmt(value, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : placeholder}
          </span>
        </button>
        {value && (
          <button type="button" aria-label="Clear date" onClick={() => pick(null)} className="absolute end-1.5 top-1.5 grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <X className="size-4" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={pop}
            role="dialog"
            aria-label={`Choose ${label.toLowerCase()}`}
            style={{ position: "fixed", ...pos }}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setOpen(false);
                trigger.current?.focus();
              }
            }}
            className="z-50 w-[19rem] rounded-2xl border bg-popover p-3 text-popover-foreground shadow-raised"
          >
            <div className="mb-2 flex items-center gap-1">
              <button type="button" aria-label="Previous month" onClick={() => goMonth(-1)} className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <ChevronLeft className="size-4 rtl:rotate-180" />
              </button>
              <div className="relative h-6 flex-1 overflow-hidden text-center">
                <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                  <motion.p key={month} aria-live="polite" initial={{ y: dir * 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -dir * 14, opacity: 0 }} transition={{ duration: 0.2 }} className="text-sm font-semibold">
                    {fmt(month, { month: "long", year: "numeric" })}
                  </motion.p>
                </AnimatePresence>
              </div>
              <button type="button" aria-label="Next month" onClick={() => goMonth(1)} className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <ChevronRight className="size-4 rtl:rotate-180" />
              </button>
            </div>

            <div role="grid" aria-label={fmt(month, { month: "long", year: "numeric" })} className="overflow-hidden">
              <div role="row" className="grid grid-cols-7">
                {heads.map((d) => (
                  <span key={d} role="columnheader" aria-label={fmt(d, { weekday: "long" })} className="grid h-7 place-items-center text-[11px] font-medium text-muted-foreground">
                    {fmt(d, { weekday: "narrow" })}
                  </span>
                ))}
              </div>
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <motion.div
                  key={month}
                  ref={(el: HTMLDivElement | null) => {
                    // The exiting grid unmounts later; never let it clear the ref to the live one.
                    if (el) grid.current = el;
                  }}
                  initial={{ x: `${dir * (rtl ? -40 : 40)}%`, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: `${dir * (rtl ? 40 : -40)}%`, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 40 }}
                  className="grid grid-cols-7"
                  onKeyDown={(e) => {
                    const r = rtl ? -1 : 1;
                    const k: Record<string, () => string> = {
                      ArrowRight: () => addDays(focus, r),
                      ArrowLeft: () => addDays(focus, -r),
                      ArrowDown: () => addDays(focus, 7),
                      ArrowUp: () => addDays(focus, -7),
                      PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
                      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1),
                      Home: () => addDays(focus, -((weekday(focus) - weekStartsOn + 7) % 7)),
                      End: () => addDays(focus, 6 - ((weekday(focus) - weekStartsOn + 7) % 7)),
                    };
                    if (k[e.key]) {
                      e.preventDefault();
                      moveFocus(k[e.key]());
                    }
                  }}
                >
                  {days.map((d) => {
                    const out = monthStart(d) !== month;
                    const sel = d === value;
                    const off = disabled(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        role="gridcell"
                        data-day={d}
                        tabIndex={d === focus ? 0 : -1}
                        aria-selected={sel}
                        aria-disabled={off || undefined}
                        aria-current={d === today ? "date" : undefined}
                        aria-label={fmt(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                        onClick={() => pick(d)}
                        onFocus={() => setFocus(d)}
                        className={cn(
                          "relative grid h-10 place-items-center rounded-full text-sm tabular-nums outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                          out ? "text-muted-foreground/50" : "text-foreground",
                          off ? "cursor-not-allowed text-muted-foreground/40 line-through" : !sel && "hover:bg-muted",
                        )}
                      >
                        {sel && <motion.span layoutId={`${id}-sel`} transition={spring} className="absolute inset-0.5 rounded-full bg-primary shadow-[0_2px_8px_-2px_color-mix(in_oklab,var(--primary)_60%,transparent)]" />}
                        <span className={cn("relative", sel && "font-semibold text-primary-foreground", d === today && !sel && "font-semibold text-primary")}>{Number(d.slice(8))}</span>
                        {d === today && <span aria-hidden className={cn("absolute bottom-1.5 size-1 rounded-full", sel ? "bg-primary-foreground" : "bg-primary")} />}
                      </button>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>

            {presets && (
              <div className="mt-2 flex flex-wrap gap-1 border-t pt-2.5">
                {PRESETS.map(([name, d]) => (
                  <button
                    key={name}
                    type="button"
                    disabled={disabled(d)}
                    onClick={() => pick(d)}
                    className={cn("h-8 rounded-full border px-2.5 text-xs font-medium outline-none transition-colors hover:bg-muted disabled:opacity-40 focus-visible:ring-[3px] focus-visible:ring-ring/50", d === value && "border-primary/40 bg-primary/10 text-primary")}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
