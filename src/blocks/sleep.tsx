// Sleep schedule dial: a 24-hour ring with a moon handle for bedtime and a
// sun handle for waking. Drag either handle around the clock, or grab the arc
// between them to shift the whole night; times snap to `step` minutes. The
// middle shows the length of the night, rolling to each new value, and turns
// green once it reaches the goal. Each handle is a role="slider" (arrows step,
// PageUp/PageDown move an hour) with a spoken time. Clocks don't mirror, so
// the dial stays the same in RTL.

import { useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/cn";

export type SleepSchedule = { bedtime: number; wake: number };

export type SleepDialProps = {
  /** Minutes after midnight for each end of the night. */
  value?: SleepSchedule;
  defaultValue?: SleepSchedule;
  onChange?: (value: SleepSchedule) => void;
  /** Snap in minutes. */
  step?: number;
  /** Hours of sleep that count as enough. */
  goal?: number;
  /** Ring thickness in px. */
  thickness?: number;
  /** Diameter in px. */
  size?: number;
  disabled?: boolean;
  className?: string;
};

const DAY = 1440;
const wrap = (m: number) => ((m % DAY) + DAY) % DAY;
const clockText = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  return `${((h + 11) % 12) + 1}:${mm} ${h < 12 ? "AM" : "PM"}`;
};
const span = (s: SleepSchedule) => wrap(s.wake - s.bedtime);

export function SleepDial({
  value: controlled,
  defaultValue = { bedtime: 23 * 60, wake: 6 * 60 + 30 },
  onChange,
  step = 15,
  goal = 8,
  thickness = 30,
  size = 232,
  disabled,
  className,
}: SleepDialProps) {
  const uid = useId().replace(/:/g, "");
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };

  const c = size / 2;
  const r = c - thickness / 2 - 2;
  const point = (m: number) => {
    const a = (m / DAY) * Math.PI * 2;
    return { x: c + r * Math.sin(a), y: c - r * Math.cos(a) };
  };

  const commit = (next: SleepSchedule) => {
    const snapped = { bedtime: wrap(Math.round(next.bedtime / step) * step), wake: wrap(Math.round(next.wake / step) * step) };
    const cur = live.current.value;
    if (snapped.bedtime === cur.bedtime && snapped.wake === cur.wake) return;
    live.current.value = snapped;
    setInner(snapped);
    live.current.onChange?.(snapped);
  };

  const dial = useRef<HTMLDivElement>(null);
  const minutesAt = (clientX: number, clientY: number) => {
    const rect = dial.current!.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const a = Math.atan2(dx, -dy);
    return wrap((a / (Math.PI * 2)) * DAY);
  };
  type Grab = { what: "bedtime" | "wake" | "both"; id: number; from: number; start: SleepSchedule };
  const grab = useRef<Grab | null>(null);
  const [held, setHeld] = useState<Grab["what"] | null>(null);
  const begin = (what: Grab["what"]) => (e: ReactPointerEvent<Element>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (what !== "both") (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    grab.current = { what, id: e.pointerId, from: minutesAt(e.clientX, e.clientY), start: live.current.value };
    setHeld(what);
  };
  const move = (e: ReactPointerEvent<Element>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    const m = minutesAt(e.clientX, e.clientY);
    if (g.what === "both") {
      const d = m - g.from;
      commit({ bedtime: g.start.bedtime + d, wake: g.start.wake + d });
    } else commit({ ...live.current.value, [g.what]: m });
  };
  const end = () => {
    grab.current = null;
    setHeld(null);
  };

  const keys = (what: "bedtime" | "wake") => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const moves: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 60, PageDown: -60 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    commit({ ...live.current.value, [what]: live.current.value[what] + moves[e.key] });
  };

  const minutes = span(value);
  const enough = minutes >= goal * 60;
  const p1 = point(value.bedtime);
  const p2 = point(value.wake);
  const arc = minutes === 0 ? "" : `M${p1.x} ${p1.y} A${r} ${r} 0 ${minutes > DAY / 2 ? 1 : 0} 1 ${p2.x} ${p2.y}`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  const handle = (what: "bedtime" | "wake") => {
    const p = what === "bedtime" ? p1 : p2;
    const t = value[what];
    const Icon = what === "bedtime" ? Moon : Sun;
    return (
      <div
        key={what}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={what === "bedtime" ? "Bedtime" : "Wake up"}
        aria-valuemin={0}
        aria-valuemax={DAY - step}
        aria-valuenow={t}
        aria-valuetext={clockText(t)}
        aria-disabled={disabled || undefined}
        onPointerDown={begin(what)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={keys(what)}
        className="absolute flex size-10 touch-none items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ left: p.x - 20, top: p.y - 20 }}
      >
        <motion.span
          className="flex items-center justify-center rounded-full bg-card text-primary shadow-raised"
          style={{ width: thickness - 4, height: thickness - 4 }}
          animate={{ scale: held === what ? 1.2 : 1 }}
          transition={{ type: "spring", stiffness: 600, damping: 20 }}
        >
          <Icon className="size-3.5" strokeWidth={2.4} />
        </motion.span>
      </div>
    );
  };

  return (
    <div dir="ltr" ref={dial} className={cn("relative shrink-0 select-none", disabled && "opacity-60", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="absolute inset-0">
        <defs>
          <linearGradient id={`sleep-${uid}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--chart-1)" />
            <stop offset="1" stopColor="var(--chart-3)" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--muted)" strokeWidth={thickness} />
        {Array.from({ length: 48 }, (_, i) => {
          const a = (i / 48) * Math.PI * 2;
          const major = i % 12 === 0;
          const inner1 = r - thickness / 2 - 6;
          const inner2 = inner1 - (major ? 7 : i % 2 === 0 ? 4 : 2);
          return (
            <line
              key={i}
              x1={c + inner1 * Math.sin(a)}
              y1={c - inner1 * Math.cos(a)}
              x2={c + inner2 * Math.sin(a)}
              y2={c - inner2 * Math.cos(a)}
              stroke="var(--muted-foreground)"
              strokeOpacity={major ? 0.7 : 0.3}
              strokeWidth={major ? 2 : 1}
              strokeLinecap="round"
            />
          );
        })}
        {[
          ["12AM", 0],
          ["6AM", 6],
          ["12PM", 12],
          ["6PM", 18],
        ].map(([text, h]) => {
          const a = ((h as number) / 24) * Math.PI * 2;
          const d = r - thickness / 2 - 24;
          return (
            <text key={text} x={c + d * Math.sin(a)} y={c - d * Math.cos(a)} textAnchor="middle" dominantBaseline="central" fontSize={9} fill="var(--muted-foreground)">
              {text}
            </text>
          );
        })}
        {arc && (
          <path
            d={arc}
            fill="none"
            stroke={`url(#sleep-${uid})`}
            strokeWidth={thickness - 6}
            strokeLinecap="round"
            className={cn("touch-none", !disabled && "cursor-grab active:cursor-grabbing")}
            style={{ pointerEvents: "stroke" }}
            onPointerDown={begin("both")}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-live="polite">
        <div className="flex h-8 items-baseline overflow-hidden text-2xl font-semibold tabular-nums">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${hours}:${mins}`}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 32 }}
            >
              {hours}
              <span className="text-sm font-medium text-muted-foreground">h</span>
              {mins > 0 && (
                <>
                  {" "}
                  {mins}
                  <span className="text-sm font-medium text-muted-foreground">m</span>
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </div>
        <motion.span
          className={cn("mt-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors", enough ? "bg-success/15 text-success" : "text-muted-foreground")}
          animate={{ scale: enough ? [1, 1.1, 1] : 1 }}
          transition={{ duration: 0.3 }}
        >
          {enough ? "Goal met" : `Goal ${goal}h`}
        </motion.span>
      </div>
      {handle("bedtime")}
      {handle("wake")}
    </div>
  );
}
