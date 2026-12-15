// Gauge: a dial you set by dragging. Grab anywhere on the arc (or the knob)
// and the value follows your pointer around the dial; let go and the arc,
// knob and number settle on a spring. Optional zones tint the arc from calm
// to hot. The whole dial is one role="slider": arrow keys step, Page Up/Down
// jump by ten steps, Home/End go to the ends. A dial reads clockwise in any
// language, so it stays left-to-right in RTL.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type GaugeProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  unit?: string;
  /** How much of the circle the dial covers, in degrees (90–320). */
  sweep?: number;
  /** Arc width in px (in a 200px dial). */
  thickness?: number;
  /** Tint the arc green → amber → red as the value rises. */
  zones?: boolean;
  /** How lively the arc settles, 0–100. */
  bounce?: number;
  className?: string;
};

const SIZE = 200;
const C = SIZE / 2;

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: C + r * Math.sin(a), y: C - r * Math.cos(a) };
};

export function Gauge({
  value: controlled,
  defaultValue = 64,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label = "Value",
  unit = "%",
  sweep = 240,
  thickness = 14,
  zones = true,
  bounce = 30,
  className,
}: GaugeProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = Math.min(max, Math.max(min, controlled ?? inner));
  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, Math.round(n / step) * step));
    if (next === value) return;
    setInner(next);
    onChange?.(next);
  };

  const span = Math.min(320, Math.max(90, sweep));
  const half = span / 2;
  const r = C - thickness / 2 - 14;
  const frac = (value - min) / (max - min || 1);

  const [dragging, setDragging] = useState(false);
  const spring = useSpring(frac, { stiffness: 260, damping: 24 - bounce * 0.16 });
  useEffect(() => {
    spring.set(frac);
  }, [frac, spring]);

  const knobX = useTransform(spring, (f) => polar(-half + f * span, r).x);
  const knobY = useTransform(spring, (f) => polar(-half + f * span, r).y);
  // The spring may overshoot; the arc and number stay inside the range, only the knob wobbles past.
  const arcLength = useTransform(spring, (f) => Math.min(1, Math.max(0, f)));
  const shown = useTransform(arcLength, (f) => Math.round(min + f * (max - min)).toLocaleString("en-US"));

  const start = polar(-half, r);
  const end = polar(half, r);
  const arc = `M ${start.x} ${start.y} A ${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${end.x} ${end.y}`;
  // Crop the empty bottom of the dial.
  const bottom = Math.min(SIZE, C + Math.max(r * -Math.cos((half * Math.PI) / 180), 26) + thickness / 2 + 10);

  const tone = !zones ? "var(--primary)" : frac < 0.6 ? "var(--success)" : frac < 0.85 ? "var(--warning)" : "var(--destructive)";
  const ticks = Array.from({ length: 11 }, (_, i) => -half + (i / 10) * span);

  // Pointer angle (clockwise from 12 o'clock) → value. In the gap below the dial, snap to the nearer end.
  const svg = useRef<SVGSVGElement>(null);
  const fromPointer = (e: ReactPointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const scale = SIZE / box.width;
    const dx = (e.clientX - box.left) * scale - C;
    const dy = (e.clientY - box.top) * scale - C;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const clamped = deg < -half ? -half : deg > half ? half : deg;
    set(min + ((clamped + half) / span) * (max - min));
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value}${unit}`}
      className={cn(
        "relative w-56 touch-none select-none rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        dragging ? "cursor-grabbing" : "cursor-grab",
        className,
      )}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        fromPointer(e);
      }}
      onPointerMove={(e) => dragging && fromPointer(e)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        const k: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 10, PageDown: -step * 10 };
        if (e.key in k) set(value + k[e.key]);
        else if (e.key === "Home") set(min);
        else if (e.key === "End") set(max);
        else return;
        e.preventDefault();
      }}
    >
      <svg ref={svg} viewBox={`0 0 ${SIZE} ${bottom}`} className="block w-full overflow-visible" aria-hidden>
        {ticks.map((deg, i) => {
          const a = polar(deg, r + thickness / 2 + 5);
          const b = polar(deg, r + thickness / 2 + (i % 5 === 0 ? 11 : 8));
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--muted-foreground)" strokeOpacity={i % 5 === 0 ? 0.7 : 0.35} strokeWidth={1.5} strokeLinecap="round" />;
        })}
        <path d={arc} fill="none" stroke="var(--muted)" strokeWidth={thickness} strokeLinecap="round" />
        <motion.path
          d={arc}
          fill="none"
          stroke={tone}
          strokeWidth={thickness}
          strokeLinecap="round"
          style={{ pathLength: arcLength, transition: "stroke 400ms ease" }}
        />
        <motion.circle cx={knobX} cy={knobY} r={thickness / 2 + 5} fill="var(--card)" stroke={tone} strokeWidth={3} style={{ transition: "stroke 400ms ease" }} />
        <motion.circle
          cx={knobX}
          cy={knobY}
          fill={tone}
          initial={false}
          animate={{ r: dragging ? 4.5 : 3 }}
          transition={{ type: "spring", stiffness: 600, damping: 26 }}
        />
      </svg>
      <div dir="ltr" className="pointer-events-none absolute inset-x-0 top-[38%] flex flex-col items-center">
        <span className="text-4xl font-semibold tabular-nums tracking-tight">
          <motion.span>{shown}</motion.span>
          <span className="text-lg text-muted-foreground">{unit}</span>
        </span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}
