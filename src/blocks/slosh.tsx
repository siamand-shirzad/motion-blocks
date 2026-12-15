// Slosh: a glass you fill by sliding a finger up and down it. The liquid
// rises on a spring and its surface tilts and wobbles with the speed of the
// change, sloshing back and forth before it settles, so a quick slide (or a
// jump from a button) feels like pouring. The glass is a vertical
// role="slider": ArrowUp/ArrowDown step, PageUp/PageDown take bigger steps,
// Home empties and End fills it. Reduced motion drops the slosh and moves the
// level straight to its value. Vertical, so nothing mirrors in RTL.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useSpring, useTransform, useVelocity } from "motion/react";

import { cn } from "@/lib/cn";

export type SloshProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** How far the surface tips with speed, 0 (flat) to 100. */
  slosh?: number;
  /** How long it keeps wobbling, 0 (settles at once) to 100. */
  wobble?: number;
  format?: (value: number) => string;
  label?: string;
  disabled?: boolean;
  className?: string;
};

const W = 100;
const H = 150;
const GLASS = "M6 4 L94 4 L85 142 Q84.5 148 78 148 L22 148 Q15.5 148 15 142 Z";
const TOP = 10;
const BOTTOM = 146;

export function Slosh({
  value: controlled,
  defaultValue = 40,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  slosh = 60,
  wobble = 60,
  format = (n) => String(n),
  label = "Level",
  disabled,
  className,
}: SloshProps) {
  const clipId = `slosh-${useId().replace(/:/g, "")}`;
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const reduce = useReducedMotion();

  const ratio = max === min ? 0 : (value - min) / (max - min);
  const level = useSpring(ratio, { stiffness: 140, damping: 22 });
  useEffect(() => {
    if (reduce) level.jump(ratio);
    else level.set(ratio);
  }, [ratio, reduce, level]);

  // The surface tilt chases the level's speed; when the level stops, the
  // under-damped spring swings past zero a few times: that is the slosh.
  const tilt = useSpring(0, { stiffness: 90, damping: 12 - wobble * 0.1, mass: 0.7 });
  const velocity = useVelocity(level);
  const tuning = useRef({ slosh, reduce });
  tuning.current = { slosh, reduce };
  useMotionValueEvent(velocity, "change", (v) => {
    if (tuning.current.reduce) return;
    const k = tuning.current.slosh / 100;
    tilt.set(Math.max(-18, Math.min(18, -v * 22 * k)));
  });

  const surface = useTransform([level, tilt], ([l, t]: number[]) => {
    const y0 = BOTTOM - l * (BOTTOM - TOP);
    const pts: string[] = [];
    for (let x = 0; x <= W; x += 5) {
      const lean = (t * (x - W / 2)) / (W / 2);
      const ripple = Math.abs(t) * 0.22 * Math.sin((x / W) * Math.PI * 3);
      pts.push(`${x} ${(y0 + lean + ripple).toFixed(2)}`);
    }
    return `M${pts.join(" L")} L${W} ${H} L0 ${H} Z`;
  });
  const shine = useTransform(level, (l) => BOTTOM - l * (BOTTOM - TOP) + 6);

  const [held, setHeld] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, Math.round((n - min) / step) * step + min));
    if (next === live.current.value) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };
  const fromPointer = (clientY: number) => {
    const el = area.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Map the fillable part of the glass (TOP..BOTTOM of the drawing) to min..max.
    const top = r.top + (TOP / H) * r.height;
    const bottom = r.top + (BOTTOM / H) * r.height;
    const t = (bottom - clientY) / (bottom - top);
    set(min + Math.min(1, Math.max(0, t)) * (max - min));
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    setHeld(true);
    fromPointer(e.clientY);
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
      ref={area}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={format(value)}
      aria-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => held && fromPointer(e.clientY)}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onKeyDown={onKeyDown}
      className={cn(
        "relative w-28 touch-none rounded-2xl outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        !disabled && "cursor-ns-resize",
        disabled && "opacity-60",
        className,
      )}
      style={{ aspectRatio: `${W} / ${H}` }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="size-full overflow-visible" aria-hidden>
        <defs>
          <clipPath id={clipId}>
            <path d={GLASS} />
          </clipPath>
        </defs>
        <path d={GLASS} fill="var(--muted)" />
        <g clipPath={`url(#${clipId})`}>
          <motion.path d={surface} fill="var(--primary)" opacity={0.9} />
          <motion.rect x={14} y={shine} width={5} height={H} rx={2.5} fill="var(--primary-foreground)" opacity={0.18} />
          {[0.25, 0.5, 0.75].map((m) => (
            <line key={m} x1={W - 30} x2={W - 18} y1={BOTTOM - m * (BOTTOM - TOP)} y2={BOTTOM - m * (BOTTOM - TOP)} stroke="var(--foreground)" strokeOpacity={0.18} strokeWidth={1.5} strokeLinecap="round" />
          ))}
        </g>
        <path d={GLASS} fill="none" stroke="var(--border)" strokeWidth={2.5} strokeLinejoin="round" />
      </svg>
    </div>
  );
}
