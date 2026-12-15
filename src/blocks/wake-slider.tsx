// Wake slider: a scrubber whose thumb leaves a wake. Drag it quickly and a
// fading streak trails behind it, longer the faster you go, while the thumb
// stretches along its path; stop and the wake settles back into the thumb.
// The streak is driven by the thumb's own velocity, so keyboard jumps leave a
// short wake too. The thumb is a role="slider" with arrows, PageUp/PageDown,
// Home and End. Logical insets mirror it in RTL, and the wake always trails
// on the side the thumb came from. Reduced motion shows no wake at all.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useReducedMotion, useSpring, useTransform, useVelocity } from "motion/react";

import { cn } from "@/lib/cn";

export type WakeSliderProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Longest wake, in px. */
  wake?: number;
  /** How much the thumb stretches with speed, 0 to 100. */
  squash?: number;
  format?: (value: number) => string;
  label?: string;
  disabled?: boolean;
  className?: string;
};

const THUMB = 18;

export function WakeSlider({
  value: controlled,
  defaultValue = 0,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  wake = 120,
  squash = 50,
  format = (n) => String(n),
  label = "Position",
  disabled,
  className,
}: WakeSliderProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const reduce = useReducedMotion();

  const ratio = max === min ? 0 : (value - min) / (max - min);
  const pos = useSpring(ratio, { stiffness: 380, damping: 34 });
  useEffect(() => {
    if (reduce) pos.jump(ratio);
    else pos.set(ratio);
  }, [ratio, reduce, pos]);
  const posPct = useTransform(pos, (v) => `${v * 100}%`);

  // Velocity in track-widths per second, smoothed so the wake eases in and out.
  const track = useRef<HTMLDivElement>(null);
  // Read by the transforms below, which keep the function they were created with.
  const cfg = useRef({ width: 280, rtl: false, wake, squash, reduce });
  cfg.current = { ...cfg.current, wake, squash, reduce };
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      cfg.current.width = el.getBoundingClientRect().width || 280;
      cfg.current.rtl = getComputedStyle(el).direction === "rtl";
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const velocity = useVelocity(pos);
  const smooth = useSpring(velocity, { stiffness: 260, damping: 30 });
  const wakeLen = useTransform(smooth, (v) => (cfg.current.reduce ? 0 : Math.min(cfg.current.wake, Math.abs(v) * cfg.current.width * 0.12)));
  // Moving toward the end, the wake lies on the start side of the thumb, and vice versa.
  const wakeMargin = useTransform([smooth, wakeLen], ([v, len]: number[]) => (v > 0 ? -len : 0));
  const wakeImage = useTransform(smooth, (v) => `linear-gradient(to ${v > 0 !== cfg.current.rtl ? "right" : "left"}, transparent, var(--primary))`);
  const wakeOpacity = useTransform(wakeLen, (len) => Math.min(0.75, len / 40));
  const stretch = useTransform(smooth, (v) => (cfg.current.reduce ? 1 : 1 + Math.min(0.9, Math.abs(v) * 0.9) * (cfg.current.squash / 100)));
  const pinch = useTransform(stretch, (s) => 1 / Math.sqrt(s));

  const [held, setHeld] = useState(false);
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
    cfg.current.rtl = getComputedStyle(e.currentTarget).direction === "rtl";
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

  return (
    <div className={cn("w-full max-w-xs select-none", disabled && "opacity-60", className)}>
      <div
        ref={track}
        className={cn("relative h-10 touch-none", !disabled && "cursor-pointer")}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => held && fromPointer(e.clientX)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-muted">
          <motion.div className="h-full rounded-full bg-primary/35" style={{ width: posPct }} />
        </div>
        <motion.div
          aria-hidden
          className="pointer-events-none absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full"
          style={{ insetInlineStart: posPct, width: wakeLen, marginInlineStart: wakeMargin, backgroundImage: wakeImage, opacity: wakeOpacity }}
        />
        <motion.div className="absolute top-1/2 -mt-5 flex size-10 items-center justify-center" style={{ insetInlineStart: posPct, marginInlineStart: -20 }}>
          <motion.div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={format(value)}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown}
            className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <motion.span
              className="rounded-full bg-primary shadow-raised"
              style={{ width: THUMB, height: THUMB, scaleX: stretch, scaleY: pinch }}
              animate={{ scale: held ? 1.15 : 1 }}
              transition={{ type: "spring", stiffness: 600, damping: 24 }}
            />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
