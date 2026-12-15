// Drip slider: a slider made of something thick. While you hold or focus the
// thumb, a drop of the fill swells out of it and hangs below the track with
// the value inside, joined to the thumb by a gooey neck (an SVG blur +
// alpha-threshold filter). The drop trails a little behind the thumb and
// sways when you stop; let go and it is drawn back up into the track.
// The thumb is a role="slider" with arrows, PageUp/PageDown, Home and End.
// Logical insets make it mirror in RTL.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type DripSliderProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** How thick the liquid is: the blur radius of the goo, 2–12. */
  viscosity?: number;
  /** How far the drop hangs below the track, in px. */
  depth?: number;
  /** How much the drop sways behind the thumb, 0 (none) to 100. */
  sway?: number;
  format?: (value: number) => string;
  label?: string;
  disabled?: boolean;
  className?: string;
};

const THUMB = 22;
const DROP = 34;

export function DripSlider({
  value: controlled,
  defaultValue = 40,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  viscosity = 6,
  depth = 34,
  sway = 50,
  format = (n) => String(n),
  label = "Amount",
  disabled,
  className,
}: DripSliderProps) {
  const filterId = `drip-${useId().replace(/:/g, "")}`;
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const reduce = useReducedMotion();

  const ratio = max === min ? 0 : (value - min) / (max - min);
  const pos = useSpring(ratio, { stiffness: 900, damping: 60 });
  const lag = useSpring(ratio, { stiffness: 220 - sway, damping: 26 - sway * 0.16, mass: 0.9 });
  useEffect(() => {
    if (reduce) {
      pos.jump(ratio);
      lag.jump(ratio);
    } else {
      pos.set(ratio);
      lag.set(ratio);
    }
  }, [ratio, reduce, pos, lag]);
  const posPct = useTransform(pos, (v) => `${v * 100}%`);
  const lagPct = useTransform(lag, (v) => `${v * 100}%`);

  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);
  const open = held || focused;
  const track = useRef<HTMLDivElement>(null);

  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, Math.round((n - min) / step) * step + min));
    if (next === live.current.value) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };
  const fromPointer = (clientX: number) => {
    const el = track.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let t = (clientX - r.left) / r.width;
    if (getComputedStyle(el).direction === "rtl") t = 1 - t;
    set(min + Math.min(1, Math.max(0, t)) * (max - min));
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
    setHeld(true);
    fromPointer(e.clientX);
    e.preventDefault();
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const big = Math.max(step, (max - min) / 10);
    const moves: Record<string, number> = { ArrowUp: step, ArrowDown: -step, ArrowRight: rtl ? -step : step, ArrowLeft: rtl ? step : -step, PageUp: big, PageDown: -big };
    if (e.key in moves) set(live.current.value + moves[e.key]);
    else if (e.key === "Home") set(min);
    else if (e.key === "End") set(max);
    else return;
    e.preventDefault();
  };

  const dropMotion = {
    animate: open ? { y: depth, scale: 1 } : { y: 0, scale: 0.3 },
    transition: { type: "spring" as const, stiffness: open ? 260 : 380, damping: open ? 15 : 24 },
  };

  return (
    <div className={cn("w-full max-w-xs select-none", disabled && "opacity-60", className)} style={{ paddingBottom: depth + DROP / 2 - 6 }}>
      <svg aria-hidden className="absolute size-0">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation={viscosity} result="blur" />
            <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div
        ref={track}
        className={cn("relative h-10 touch-none", !disabled && "cursor-pointer")}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => held && fromPointer(e.clientX)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-muted" />
        {/* The liquid: fill, thumb and drop share one goo filter so they melt together. */}
        <div className="pointer-events-none absolute -inset-x-6 -top-6 -bottom-24 px-6 pt-6" style={{ filter: `url(#${filterId})` }}>
          <div className="relative h-10">
            <motion.div className="absolute top-1/2 start-0 h-2 -translate-y-1/2 rounded-full bg-primary" style={{ width: posPct }} />
            <motion.div className="absolute top-1/2 rounded-full bg-primary" style={{ insetInlineStart: posPct, width: THUMB, height: THUMB, marginInlineStart: -THUMB / 2, marginTop: -THUMB / 2 }} />
            <motion.div className="absolute top-1/2" style={{ insetInlineStart: lagPct, marginInlineStart: -DROP / 2, marginTop: -DROP / 2 }}>
              <motion.div className="rounded-full bg-primary" style={{ width: DROP, height: DROP }} initial={false} {...dropMotion} />
            </motion.div>
          </div>
        </div>
        {/* Crisp layers above the goo: the value in the drop and the focusable thumb. */}
        <motion.div className="pointer-events-none absolute top-1/2" style={{ insetInlineStart: lagPct, marginInlineStart: -DROP / 2, marginTop: -DROP / 2 }}>
          <motion.span
            dir="ltr"
            className="flex items-center justify-center text-[11px] font-semibold text-primary-foreground tabular-nums"
            style={{ width: DROP, height: DROP }}
            initial={false}
            animate={{ y: open ? depth : 0, opacity: open ? 1 : 0 }}
            transition={dropMotion.transition}
          >
            {format(value)}
          </motion.span>
        </motion.div>
        <motion.div className="absolute top-1/2 -mt-5 size-10" style={{ insetInlineStart: posPct, marginInlineStart: -20 }}>
          <div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={format(value)}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="size-2 rounded-full bg-primary-foreground/80" />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
