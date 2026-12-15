// Uptime bars: a status-page strip with one bar per day, coloured by how the
// day went (operational, degraded, outage). Hovering a bar lifts it and the
// ones beside it in a soft wave, and a tooltip springs along to show the date,
// uptime and any incident. The strip is one focusable group: arrow keys walk
// the days, Home/End jump to the ends, and the focused day is announced. With
// nothing hovered it rests on the latest day. Days run oldest → newest from the
// inline start, so the strip mirrors in RTL; figures stay left-to-right.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type UptimeDay = {
  date: Date;
  /** Uptime for the day, 0–100. */
  uptime: number;
  incident?: string;
};

export type UptimeBarsProps = {
  name?: string;
  days?: UptimeDay[];
  /** How many of the most recent days to show. */
  count?: number;
  /** Gap between bars in px. */
  gap?: number;
  /** Bar corner radius in px. */
  corner?: number;
  /** How far the hovered bar and its neighbours rise, 0–100. */
  lift?: number;
  className?: string;
};

const INCIDENTS = ["Elevated API latency", "Partial outage in eu-west", "Webhook delivery delays", "Degraded search indexing", "Login errors for some users"];

/** A small seeded PRNG so the sample history is the same on every render. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function sampleDays(n: number): UptimeDay[] {
  const rand = seeded(42);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (n - 1 - i));
    const r = rand();
    if (r < 0.04) return { date, uptime: 92 + rand() * 4, incident: INCIDENTS[Math.floor(rand() * INCIDENTS.length)] };
    if (r < 0.12) return { date, uptime: 98.6 + rand() * 1.2, incident: INCIDENTS[Math.floor(rand() * INCIDENTS.length)] };
    return { date, uptime: 100 };
  });
}

const DEFAULT_DAYS = sampleDays(90);

const tone = (u: number) => (u >= 99.95 ? "success" : u >= 98 ? "warning" : "destructive");
const TONE_LABEL = { success: "Operational", warning: "Degraded", destructive: "Outage" } as const;
const TONE_BG = { success: "bg-success", warning: "bg-warning", destructive: "bg-destructive" } as const;
const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fmtPct = (n: number) => `${n >= 99.995 ? "100" : n.toFixed(2)}%`;

export function UptimeBars({ name = "Public API", days = DEFAULT_DAYS, count = 60, gap = 3, corner = 3, lift = 50, className }: UptimeBarsProps) {
  const shown = useMemo(() => days.slice(-Math.max(1, count)), [days, count]);
  const last = shown.length - 1;
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useEffect(() => {
    if (strip.current) setRtl(getComputedStyle(strip.current).direction === "rtl");
  }, []);

  const current = active ?? last;
  const day = shown[current];
  const average = shown.reduce((s, d) => s + d.uptime, 0) / shown.length;
  const t = tone(day.uptime);
  const engaged = active !== null;

  const pick = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = strip.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    const i = Math.floor((rtl ? 1 - f : f) * shown.length);
    setActive(Math.max(0, Math.min(last, i)));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const map: Record<string, number> = { [fwd]: current + 1, [back]: current - 1, Home: 0, End: last, PageUp: current - 7, PageDown: current + 7 };
    if (e.key in map) {
      e.preventDefault();
      setActive(Math.max(0, Math.min(last, map[e.key])));
    } else if (e.key === "Escape") setActive(null);
  };

  // Tooltip anchored at the bar but pulled inward near the edges so it never leaves the card.
  const frac = shown.length > 1 ? current / last : 0.5;
  const lift01 = lift / 100;

  return (
    <div className={cn("w-full max-w-md rounded-xl border bg-card p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center gap-2">
        <span className="relative flex size-2.5">
          <span className="absolute inset-0 rounded-full bg-success opacity-60 motion-safe:animate-ping" />
          <span className="relative size-2.5 rounded-full bg-success" />
        </span>
        <span className="text-sm font-medium">{name}</span>
        <span dir="ltr" className="ms-auto text-xs tabular-nums text-muted-foreground">
          {fmtPct(average)} uptime
        </span>
      </div>

      <div className="relative pt-[4.5rem]">
        <AnimatePresence>
          {(engaged || focused) && (
            <motion.div
              key="tip"
              className="pointer-events-none absolute top-0 z-10 w-44 rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-raised"
              style={{ insetInlineStart: `${frac * 100}%` }}
              initial={{ opacity: 0, y: 6, scale: 0.96, x: `${(rtl ? 1 : -1) * frac * 100}%` }}
              animate={{ opacity: 1, y: 0, scale: 1, x: `${(rtl ? 1 : -1) * frac * 100}%` }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 500, damping: 34 }}
            >
              <div className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", TONE_BG[t])} />
                <span className="font-medium">{TONE_LABEL[t]}</span>
                <span dir="ltr" className="ms-auto tabular-nums text-muted-foreground">{fmtPct(day.uptime)}</span>
              </div>
              <div className="mt-0.5 text-muted-foreground">{fmtDate(day.date)}</div>
              {day.incident && <div className="mt-1 truncate text-foreground">{day.incident}</div>}
            </motion.div>
          )}
        </AnimatePresence>

        <div
          ref={strip}
          role="group"
          tabIndex={0}
          aria-label={`${name} uptime, last ${shown.length} days. Use arrow keys to inspect a day.`}
          className="flex h-9 touch-pan-y items-end rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          style={{ gap }}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setActive(null);
          }}
        >
          {shown.map((d, i) => {
            const dist = Math.abs(i - current);
            const rise = engaged ? Math.max(0, 1 - dist / 3) : 0;
            const k = tone(d.uptime);
            return (
              <motion.span
                key={d.date.toDateString()}
                className={cn("h-full min-w-0 flex-1 origin-bottom", TONE_BG[k], engaged && dist > 0 && "opacity-70")}
                style={{ borderRadius: corner }}
                initial={false}
                animate={{ scaleY: 1 + rise * 0.35 * lift01, y: -rise * 3 * lift01 }}
                transition={{ type: "spring", stiffness: 520, damping: 26 }}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex text-[11px] text-muted-foreground">
        <span>{shown.length} days ago</span>
        <span className="ms-auto">Today</span>
      </div>
      <span className="sr-only" aria-live="polite">
        {focused ? `${fmtDate(day.date)}: ${TONE_LABEL[t]}, ${fmtPct(day.uptime)} uptime${day.incident ? `. ${day.incident}` : ""}` : ""}
      </span>
    </div>
  );
}
