// Numeric stepper: a number field in three shapes (a tall vertical wheel, a
// horizontal field with a unit, and a compact pill) sharing one behaviour.
// Drag the number to change it (up, or toward +, counts up) and flick to
// glide a few more steps; press − or + to step, or hold to repeat faster and
// faster, with the step itself growing to ×5 then ×10 on a long hold (a small
// badge shows the rate). Each value rolls in from the direction it came.
// The number is a real spinbutton: arrow keys, Page Up/Down, Home and End.
// Horizontal drags mirror in RTL; digits stay left to right.

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, ChevronUp, Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type StepperNumericVariant = "vertical" | "horizontal" | "pill";

export type StepperNumericProps = {
  variant?: StepperNumericVariant;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Shown after the number, e.g. "min" or "kg". */
  unit?: string;
  label?: string;
  /** Pixels of drag per step. */
  dragDistance?: number;
  /** Holding a button speeds up and grows the step (×5, ×10). */
  accelerate?: boolean;
  /** How lively the digits land, 0 (none) to 100. */
  bounce?: number;
  disabled?: boolean;
  className?: string;
};

const SLOP = 6;
const HOLD_DELAY = 380;

export function StepperNumeric({
  variant = "horizontal",
  value: controlled,
  defaultValue = 0,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
  label = "Value",
  dragDistance = 16,
  accelerate = true,
  bounce = 35,
  disabled,
  className,
}: StepperNumericProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const reduced = useReducedMotion();
  const [dir, setDir] = useState(1);
  const [rate, setRate] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const nudge = (delta: number) => {
    const next = Math.min(max, Math.max(min, Math.round((live.current.value + delta) / step) * step));
    if (next === live.current.value) return false;
    setDir(next > live.current.value ? 1 : -1);
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
    return true;
  };

  // Hold to repeat; with accelerate the interval shrinks and the step grows.
  const hold = useRef<{ timer?: number; delay: number; count: number; repeated: boolean }>({ delay: 150, count: 0, repeated: false });
  const stopHold = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.timer = undefined;
    setRate(1);
  };
  useEffect(() => () => window.clearTimeout(hold.current.timer), []);
  const holdProps = (sign: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabled || e.button !== 0) return;
      window.clearTimeout(hold.current.timer);
      hold.current = { delay: 150, count: 0, repeated: false };
      const tick = () => {
        const h = hold.current;
        h.repeated = true;
        h.count += 1;
        const mult = accelerate ? (h.count > 30 ? 10 : h.count > 14 ? 5 : 1) : 1;
        setRate(mult * sign);
        if (!nudge(sign * step * mult)) return stopHold();
        h.delay = accelerate ? Math.max(45, h.delay * 0.86) : 120;
        h.timer = window.setTimeout(tick, h.delay);
      };
      hold.current.timer = window.setTimeout(tick, HOLD_DELAY);
    },
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      if (hold.current.repeated) hold.current.repeated = false;
      else nudge(sign * step);
    },
  });

  // Drag the number along the variant's axis.
  const vertical = variant === "vertical";
  const drag = useRef<{ id: number; start: number; steps: number; active: boolean; samples: { p: number; t: number }[] } | null>(null);
  const axis = (e: ReactPointerEvent) => (vertical ? -e.clientY : e.clientX * (rtl ? -1 : 1));
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    const p = axis(e);
    drag.current = { id: e.pointerId, start: p, steps: 0, active: false, samples: [{ p, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const p = axis(e);
    if (!d.active) {
      if (Math.abs(p - d.start) < SLOP) return;
      d.active = true;
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.samples = [...d.samples.slice(-4), { p, t: e.timeStamp }];
    const steps = Math.trunc((p - d.start) / dragDistance);
    if (steps !== d.steps) {
      nudge((steps - d.steps) * step);
      d.steps = steps;
    }
  };
  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d?.active) return;
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    const dt = b.t - a.t;
    if (dt >= 16 && dt < 160) {
      const v = (b.p - a.p) / dt;
      const extra = Math.max(-10, Math.min(10, Math.trunc((v * 130) / dragDistance)));
      if (Math.abs(v) > 0.6 && extra) nudge(extra * step);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowUp: step, ArrowDown: -step, PageUp: step * 10, PageDown: -step * 10 };
    if (!vertical) {
      keys[rtl ? "ArrowLeft" : "ArrowRight"] = step;
      keys[rtl ? "ArrowRight" : "ArrowLeft"] = -step;
    }
    if (e.key in keys) nudge(keys[e.key]);
    else if (e.key === "Home") nudge(min - value);
    else if (e.key === "End") nudge(max - value);
    else return;
    e.preventDefault();
  };

  const roll = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: 30 - bounce * 0.18 };
  const number = (n: number, extra?: string) => (
    <span className={cn("relative inline-flex overflow-hidden tabular-nums", extra)} dir="ltr">
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.span
          key={n}
          custom={dir}
          variants={{
            enter: (d: number) => ({ y: d > 0 ? "70%" : "-70%", opacity: 0, filter: "blur(2px)" }),
            center: { y: "0%", opacity: 1, filter: "blur(0px)" },
            exit: (d: number) => ({ y: d > 0 ? "-70%" : "70%", opacity: 0, filter: "blur(2px)" }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={roll}
          className="inline-block"
        >
          {n.toLocaleString("en-US")}
        </motion.span>
      </AnimatePresence>
    </span>
  );

  const spin = (
    <span
      role="spinbutton"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={unit ? `${value} ${unit}` : undefined}
      onKeyDown={onKeyDown}
      className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
    />
  );
  const surface = cn("relative flex select-none items-center justify-center", !disabled && (vertical ? "cursor-ns-resize touch-pan-x" : "cursor-ew-resize touch-pan-y"));
  const btn = "relative flex shrink-0 select-none touch-manipulation items-center justify-center text-foreground transition-colors hover:bg-muted active:bg-muted disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";
  // The held button shows its current rate; rate is signed by direction.
  const badge = (sign: number) => (
    <AnimatePresence>
      {Math.sign(rate) === sign && Math.abs(rate) > 1 && (
        <motion.span
          key={rate}
          className={cn("pointer-events-none absolute z-10", vertical ? "top-1 end-2" : "-top-2 -end-2", " rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground shadow-card")}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={roll}
        >
          ×{Math.abs(rate)}
        </motion.span>
      )}
    </AnimatePresence>
  );
  const dragProps = { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag };

  if (vertical) {
    const neighbour = (n: number) => (n >= min && n <= max ? n.toLocaleString("en-US") : "");
    return (
      <div ref={root} role="group" aria-label={label} className={cn("flex w-20 flex-col items-stretch overflow-hidden rounded-2xl border bg-card shadow-card", disabled && "opacity-60", className)}>
        <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={disabled || value >= max} className={cn(btn, "h-10")} {...holdProps(1)}>
          <ChevronUp className="size-4" />
          {badge(1)}
        </button>
        <div className={cn(surface, "h-28 flex-col border-y")} {...dragProps}>
          <span aria-hidden dir="ltr" className="text-xs tabular-nums text-muted-foreground/50">{neighbour(value + step)}</span>
          <motion.span aria-hidden animate={{ scale: dragging ? 1.08 : 1 }} transition={roll} className="my-1 flex flex-col items-center">
            {number(value, "text-2xl font-semibold")}
            {unit && <span className="text-[11px] text-muted-foreground">{unit}</span>}
          </motion.span>
          <span aria-hidden dir="ltr" className="text-xs tabular-nums text-muted-foreground/50">{neighbour(value - step)}</span>
          {spin}
        </div>
        <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={disabled || value <= min} className={cn(btn, "h-10")} {...holdProps(-1)}>
          <ChevronDown className="size-4" />
          {badge(-1)}
        </button>
      </div>
    );
  }

  const pill = variant === "pill";
  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      className={cn(
        "relative flex items-stretch border bg-card shadow-card",
        pill ? "h-10 rounded-full p-0.5" : "h-12 w-52 overflow-visible rounded-2xl",
        disabled && "opacity-60",
        className,
      )}
    >
      <button
        type="button"
        aria-label={`Decrease ${label.toLowerCase()}`}
        disabled={disabled || value <= min}
        className={cn(btn, pill ? "size-9 rounded-full" : "w-12 rounded-s-2xl")}
        {...holdProps(-1)}
      >
        <Minus className="size-4" />
        {badge(-1)}
      </button>
      <div className={cn(surface, pill ? "min-w-10 px-1" : "flex-1 border-x")} {...dragProps}>
        <motion.span aria-hidden animate={{ scale: dragging ? 1.08 : 1 }} transition={roll} className="flex items-baseline gap-1">
          {number(value, pill ? "text-sm font-semibold" : "text-lg font-semibold")}
          {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
        </motion.span>
        {spin}
      </div>
      <button
        type="button"
        aria-label={`Increase ${label.toLowerCase()}`}
        disabled={disabled || value >= max}
        className={cn(btn, pill ? "size-9 rounded-full" : "w-12 rounded-e-2xl")}
        {...holdProps(1)}
      >
        <Plus className="size-4" />
        {badge(1)}
      </button>
    </div>
  );
}
