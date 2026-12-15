// Humidity dial: a 240° gauge for a humidifier's target. Drag anywhere on
// the dial (or the knob) around the arc; the knob follows on a spring, a drop
// in the middle fills to the same level, and the reading says whether the
// air will feel dry, comfortable or damp. The comfortable band is drawn on the
// track. The dial is a role="slider" with arrows, PageUp/PageDown, Home and
// End. Gauges read like charts, so it stays left-to-right in RTL.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type HumidityDialProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Lower edge of the comfortable band, %. */
  comfortMin?: number;
  /** Upper edge of the comfortable band, %. */
  comfortMax?: number;
  /** How lively the knob and drop settle, 0 (none) to 100. */
  bounce?: number;
  size?: number;
  label?: string;
  disabled?: boolean;
  className?: string;
};

const SWEEP = 240;
const START = -SWEEP / 2;
const DROP = "M0 -26 C 9 -13 18 -3 18 8 A 18 18 0 0 1 -18 8 C -18 -3 -9 -13 0 -26 Z";

export function HumidityDial({
  value: controlled,
  defaultValue = 45,
  onChange,
  min = 20,
  max = 80,
  step = 1,
  comfortMin = 40,
  comfortMax = 60,
  bounce = 40,
  size = 200,
  label = "Target humidity",
  disabled,
  className,
}: HumidityDialProps) {
  const uid = useId().replace(/:/g, "");
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const reduce = useReducedMotion();

  const toT = (v: number) => (max === min ? 0 : (v - min) / (max - min));
  const t = toT(value);
  const knob = useSpring(t, { stiffness: 380, damping: 32 - bounce * 0.2 });
  const level = useSpring(t, { stiffness: 140, damping: 18 - bounce * 0.08 });
  useEffect(() => {
    if (reduce) {
      knob.jump(t);
      level.jump(t);
    } else {
      knob.set(t);
      level.set(t);
    }
  }, [t, reduce, knob, level]);

  const c = size / 2;
  const r = c - 18;
  const polar = (deg: number, radius = r) => {
    const a = (deg * Math.PI) / 180;
    return { x: c + radius * Math.sin(a), y: c - radius * Math.cos(a) };
  };
  const arcPath = (from: number, to: number) => {
    const a = polar(from);
    const b = polar(to);
    return `M${a.x} ${a.y} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
  };
  const geo = useRef({ c, r });
  geo.current = { c, r };
  const knobX = useTransform(knob, (k) => geo.current.c + geo.current.r * Math.sin(((START + k * SWEEP) * Math.PI) / 180) - 20);
  const knobY = useTransform(knob, (k) => geo.current.c - geo.current.r * Math.cos(((START + k * SWEEP) * Math.PI) / 180) - 20);
  const fillLen = knob; // pathLength of the value arc
  const dropTop = useTransform(level, (l) => 26 - l * 52);

  const zone = value < comfortMin ? "Dry" : value > comfortMax ? "Damp" : "Comfortable";
  const zoneClass = zone === "Comfortable" ? "text-success" : zone === "Dry" ? "text-warning" : "text-chart-1";

  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, Math.round((n - min) / step) * step + min));
    if (next === live.current.value) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };
  const box = useRef<HTMLDivElement>(null);
  const fromPointer = (x: number, y: number) => {
    const rect = box.current!.getBoundingClientRect();
    let deg = (Math.atan2(x - (rect.left + rect.width / 2), -(y - (rect.top + rect.height / 2))) * 180) / Math.PI;
    // In the gap at the bottom, the end on the same side is always the nearer one.
    deg = Math.min(SWEEP / 2, Math.max(-SWEEP / 2, deg));
    set(min + ((deg - START) / SWEEP) * (max - min));
  };
  const [held, setHeld] = useState(false);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    setHeld(true);
    fromPointer(e.clientX, e.clientY);
    e.preventDefault();
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const big = Math.max(step, (max - min) / 10);
    const moves: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: big, PageDown: -big };
    if (e.key in moves) set(live.current.value + moves[e.key]);
    else if (e.key === "Home") set(min);
    else if (e.key === "End") set(max);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={box}
      dir="ltr"
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value}%, ${zone.toLowerCase()}`}
      aria-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => held && fromPointer(e.clientX, e.clientY)}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onKeyDown={onKeyDown}
      className={cn(
        "relative shrink-0 touch-none rounded-full outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        !disabled && "cursor-pointer",
        disabled && "opacity-60",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="absolute inset-0 overflow-visible">
        <defs>
          <clipPath id={`drop-${uid}`}>
            <path d={DROP} />
          </clipPath>
        </defs>
        <path d={arcPath(START, START + SWEEP)} fill="none" stroke="var(--muted)" strokeWidth={14} strokeLinecap="round" />
        <path
          d={arcPath(START + toT(comfortMin) * SWEEP, START + toT(comfortMax) * SWEEP)}
          fill="none"
          stroke="var(--success)"
          strokeOpacity={0.25}
          strokeWidth={14}
        />
        <motion.path d={arcPath(START, START + SWEEP)} fill="none" stroke="var(--chart-2)" strokeWidth={6} strokeLinecap="round" style={{ pathLength: fillLen }} />
        {Array.from({ length: 13 }, (_, i) => {
          const deg = START + (i / 12) * SWEEP;
          const a = polar(deg, r - 15);
          const b = polar(deg, r - (i % 3 === 0 ? 22 : 19));
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--muted-foreground)" strokeOpacity={i % 3 === 0 ? 0.6 : 0.3} strokeLinecap="round" />;
        })}
        <g transform={`translate(${c} ${c - 22})`}>
          <path d={DROP} fill="var(--muted)" />
          <g clipPath={`url(#drop-${uid})`}>
            <motion.rect x={-20} width={40} height={60} y={dropTop} fill="var(--chart-2)" />
          </g>
          <path d={DROP} fill="none" stroke="var(--chart-2)" strokeOpacity={0.5} strokeWidth={1.5} />
        </g>
      </svg>
      <motion.span className="pointer-events-none absolute top-0 left-0 flex size-10 items-center justify-center" style={{ x: knobX, y: knobY }}>
        <motion.span
          className="size-6 rounded-full border-[3px] border-chart-2 bg-card shadow-raised"
          animate={{ scale: held ? 1.2 : 1 }}
          transition={{ type: "spring", stiffness: 600, damping: 20 }}
        />
      </motion.span>
      <div className="pointer-events-none absolute inset-x-0 bottom-[22%] flex flex-col items-center">
        <span className="text-3xl font-semibold tabular-nums">
          {value}
          <span className="text-base font-medium text-muted-foreground">%</span>
        </span>
        <span className="relative h-4 w-28 overflow-hidden text-center text-xs font-medium">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={zone}
              className={cn("absolute inset-x-0", zoneClass)}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
            >
              {zone}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
}
