// Range: a two-thumb slider for picking a span, such as a price band. Press
// anywhere on the track and the nearer thumb jumps there on a spring, then
// follows the pointer; a value bubble rises above the thumb while it is held
// or focused. The thumbs never cross and keep `minGap` apart. Each thumb is a
// real role="slider" with arrows, PageUp/PageDown, Home and End. Positions use
// logical insets, so the whole control mirrors in RTL (and so do the arrows).

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type RangeSliderProps = {
  value?: [number, number];
  defaultValue?: [number, number];
  onChange?: (value: [number, number]) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Smallest distance the two thumbs keep apart. */
  minGap?: number;
  /** How lively the thumbs settle, 0 (none) to 100. */
  bounce?: number;
  /** Show the value bubble above a held or focused thumb. */
  bubbles?: boolean;
  format?: (value: number) => string;
  label?: string;
  disabled?: boolean;
  className?: string;
};

const THUMB = 22;

function Thumb({
  pos,
  value,
  min,
  max,
  text,
  label,
  held,
  bubble,
  disabled,
  onKeyDown,
  onFocusChange,
}: {
  pos: MotionValue<string>;
  value: number;
  min: number;
  max: number;
  text: string;
  label: string;
  held: boolean;
  bubble: boolean;
  disabled?: boolean;
  onKeyDown: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  onFocusChange: (focused: boolean) => void;
}) {
  return (
    <motion.div className="absolute top-1/2 z-10 -mt-5 flex size-10 items-center justify-center" style={{ insetInlineStart: pos, marginInlineStart: -20 }}>
      <AnimatePresence>
        {bubble && (
          <motion.span
            initial={{ opacity: 0, y: 6, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.7 }}
            transition={{ type: "spring", stiffness: 520, damping: 26 }}
            dir="ltr"
            className="pointer-events-none absolute bottom-full mb-1 rounded-md bg-foreground px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-background tabular-nums shadow-raised"
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
      <motion.div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        aria-disabled={disabled || undefined}
        onKeyDown={onKeyDown}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        animate={{ scale: held ? 1.18 : 1 }}
        transition={{ type: "spring", stiffness: 600, damping: 22 }}
        style={{ width: THUMB, height: THUMB }}
        className="rounded-full border-2 border-primary bg-card shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
    </motion.div>
  );
}

export function RangeSlider({
  value: controlled,
  defaultValue = [20, 80],
  onChange,
  min = 0,
  max = 100,
  step = 1,
  minGap = 0,
  bounce = 35,
  bubbles = true,
  format = (n) => String(n),
  label = "Range",
  disabled,
  className,
}: RangeSliderProps) {
  const [inner, setInner] = useState<[number, number]>(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };

  const reduce = useReducedMotion();
  const spring = { stiffness: 520, damping: 40 - bounce * 0.24, mass: 0.8 };
  const toRatio = (v: number) => (max === min ? 0 : (v - min) / (max - min));
  const a = useSpring(toRatio(value[0]), spring);
  const b = useSpring(toRatio(value[1]), spring);
  useEffect(() => {
    const ra = toRatio(value[0]);
    const rb = toRatio(value[1]);
    if (reduce) {
      a.jump(ra);
      b.jump(rb);
    } else {
      a.set(ra);
      b.set(rb);
    }
    // toRatio is rebuilt each render but only reads min and max, which are listed.
  }, [value[0], value[1], min, max, reduce, a, b]);
  const aPos = useTransform(a, (v) => `${v * 100}%`);
  const bPos = useTransform(b, (v) => `${v * 100}%`);
  const fillWidth = useTransform([a, b], ([x, y]: number[]) => `${Math.max(0, y - x) * 100}%`);

  const [held, setHeld] = useState<0 | 1 | null>(null);
  const [focused, setFocused] = useState<0 | 1 | null>(null);
  const track = useRef<HTMLDivElement>(null);

  const snap = (n: number) => Math.min(max, Math.max(min, Math.round((n - min) / step) * step + min));
  const commit = (index: 0 | 1, n: number) => {
    const cur = live.current.value;
    const next: [number, number] = [...cur];
    next[index] = index === 0 ? Math.min(snap(n), cur[1] - minGap) : Math.max(snap(n), cur[0] + minGap);
    next[index] = Math.min(max, Math.max(min, next[index]));
    if (next[0] === cur[0] && next[1] === cur[1]) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };

  const valueAt = (clientX: number) => {
    const el = track.current;
    if (!el) return min;
    const r = el.getBoundingClientRect();
    let t = (clientX - r.left) / r.width;
    if (getComputedStyle(el).direction === "rtl") t = 1 - t;
    return min + Math.min(1, Math.max(0, t)) * (max - min);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    const n = valueAt(e.clientX);
    const [lo, hi] = live.current.value;
    const index: 0 | 1 = Math.abs(n - lo) < Math.abs(n - hi) || (lo === hi && n < lo) ? 0 : 1;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(index);
    commit(index, n);
    // Move focus to the thumb so the keyboard continues from here.
    const thumbs = e.currentTarget.querySelectorAll<HTMLElement>('[role="slider"]');
    thumbs[index]?.focus({ preventScroll: true });
    e.preventDefault();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (held === null) return;
    commit(held, valueAt(e.clientX));
  };
  const release = () => setHeld(null);

  const keyFor = (index: 0 | 1) => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const big = Math.max(step, (max - min) / 10);
    const cur = live.current.value[index];
    const moves: Record<string, number> = {
      ArrowUp: step,
      ArrowDown: -step,
      ArrowRight: rtl ? -step : step,
      ArrowLeft: rtl ? step : -step,
      PageUp: big,
      PageDown: -big,
    };
    if (e.key in moves) commit(index, cur + moves[e.key]);
    else if (e.key === "Home") commit(index, min);
    else if (e.key === "End") commit(index, max);
    else return;
    e.preventDefault();
  };

  return (
    <div className={cn("w-full max-w-sm select-none", disabled && "opacity-60", className)}>
      <div
        ref={track}
        role="group"
        aria-label={label}
        className={cn("relative h-12 touch-none", !disabled && "cursor-pointer")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-muted" />
        <motion.div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary" style={{ insetInlineStart: aPos, width: fillWidth }} />
        {([0, 1] as const).map((i) => (
          <Thumb
            key={i}
            pos={i === 0 ? aPos : bPos}
            value={value[i]}
            min={i === 0 ? min : value[0] + minGap}
            max={i === 0 ? value[1] - minGap : max}
            text={format(value[i])}
            label={i === 0 ? `Minimum ${label.toLowerCase()}` : `Maximum ${label.toLowerCase()}`}
            held={held === i}
            bubble={bubbles && (held === i || focused === i)}
            disabled={disabled}
            onKeyDown={keyFor(i)}
            onFocusChange={(f) => setFocused((cur) => (f ? i : cur === i ? null : cur))}
          />
        ))}
      </div>
    </div>
  );
}
