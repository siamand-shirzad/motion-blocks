// World clock: a time-zone planner. Drag sideways anywhere over the cities to
// slide time forward or back; every city's clock follows, each marker glides
// along its own day/night strip, and the day label flips to Yesterday or
// Tomorrow when a city crosses midnight. "Now" springs everything back. The
// list is a keyboard slider (arrows one step, Page keys an hour). Dragging
// toward the inline end moves forward, so it mirrors in RTL. Times come from
// the browser's own time-zone data (Intl), live.

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Moon, RotateCcw, Sun } from "lucide-react";

import { cn } from "@/lib/cn";

export type City = { name: string; zone: string };

export type WorldClockProps = {
  cities?: City[];
  /** Minutes per drag step. */
  step?: number;
  /** Use a 24-hour clock. */
  hour24?: boolean;
  /** Pixels of drag per step. */
  sensitivity?: number;
  className?: string;
};

const DEFAULT_CITIES: City[] = [
  { name: "San Francisco", zone: "America/Los_Angeles" },
  { name: "London", zone: "Europe/London" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
];

function partsIn(date: Date, zone: string) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return { hour: get("hour") % 24, minute: get("minute"), dayKey: get("year") * 10000 + get("month") * 100 + get("day") };
}

export function WorldClock({ cities = DEFAULT_CITIES, step = 15, hour24 = false, sensitivity = 14, className }: WorldClockProps) {
  const [now, setNow] = useState(() => Date.now());
  const [offset, setOffset] = useState(0); // minutes
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const root = useRef<HTMLDivElement>(null);
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  const drag = useRef<{ x: number; start: number } | null>(null);
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, start: offset };
    setDragging(true);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const steps = Math.round(((e.clientX - drag.current.x) * sign) / sensitivity);
    setOffset(Math.max(-24 * 60, Math.min(24 * 60, drag.current.start + steps * step)));
  };
  const onUp = () => {
    drag.current = null;
    setDragging(false);
  };

  const at = new Date(now + offset * 60_000);
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = partsIn(new Date(now), local).dayKey;
  const sgn = offset < 0 ? "−" : "+";
  const abs = Math.abs(offset);
  const label = `${sgn}${Math.floor(abs / 60)}h${abs % 60 ? ` ${abs % 60}m` : ""}`;

  return (
    <div ref={root} className={cn("flex w-72 flex-col gap-2 rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div className="flex h-8 items-center justify-between ps-1">
        <span className="text-xs font-medium text-muted-foreground">{offset ? "Planning ahead" : "Right now · drag to plan"}</span>
        <AnimatePresence initial={false}>
          {offset !== 0 && (
            <motion.button
              type="button"
              onClick={() => setOffset(0)}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="relative flex h-8 items-center gap-1.5 rounded-full bg-accent px-2.5 text-xs font-semibold text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span dir="ltr" className="tabular-nums">{label}</span>
              <RotateCcw className="size-3" aria-hidden />
              <span className="sr-only">Back to now</span>
              <span aria-hidden className="absolute -inset-1" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Shift time"
        aria-valuemin={-24 * 60}
        aria-valuemax={24 * 60}
        aria-valuenow={offset}
        aria-valuetext={offset ? `${label} from now` : "Now"}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={(e) => {
          const map: Record<string, number> = { ArrowRight: step * sign, ArrowUp: step, ArrowLeft: -step * sign, ArrowDown: -step, PageUp: 60, PageDown: -60 };
          if (e.key in map) setOffset((o) => Math.max(-1440, Math.min(1440, o + map[e.key])));
          else if (e.key === "Home" || e.key === "Escape") setOffset(0);
          else return;
          e.preventDefault();
        }}
        className={cn("flex flex-col gap-1 rounded-xl touch-pan-y select-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", dragging ? "cursor-grabbing" : "cursor-grab")}
      >
        {cities.map((c) => {
          const { hour, minute, dayKey } = partsIn(at, c.zone);
          const day = dayKey === today ? "Today" : dayKey > today ? "Tomorrow" : "Yesterday";
          const night = hour < 6 || hour >= 19;
          const shown = hour24 ? `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : `${hour % 12 || 12}:${String(minute).padStart(2, "0")}`;
          return (
            <motion.div key={c.zone} animate={{ scale: dragging ? 0.98 : 1 }} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-muted/60">
              <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", night ? "bg-foreground text-background" : "bg-warning/25 text-foreground")}>
                {night ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
              </span>
              <div className="min-w-0 flex-1 text-start">
                <div className="truncate text-[13px] font-semibold">{c.name}</div>
                {/* A day strip: night at both ends, the marker at this city's hour. */}
                <div dir="ltr" className="relative mt-1 h-1.5">
                  <span className="absolute inset-0 rounded-full opacity-50" style={{ background: "linear-gradient(90deg, var(--muted-foreground) 0 22%, var(--warning) 32% 72%, var(--muted-foreground) 82%)" }} />
                  <motion.span
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground shadow-card"
                    initial={false}
                    animate={{ left: `${((hour + minute / 60) / 24) * 100}%` }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span dir="ltr" className="text-base font-semibold leading-tight tabular-nums">
                  {shown}
                  {!hour24 && <span className="ms-0.5 text-[10px] font-semibold text-muted-foreground">{hour < 12 ? "AM" : "PM"}</span>}
                </span>
                <span className={cn("text-[10px]", day === "Today" ? "text-muted-foreground" : "font-semibold text-primary")}>{day}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
