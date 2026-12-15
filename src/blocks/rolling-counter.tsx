// Rolling counter: a number input between − and + whose digits roll like a
// real odometer. Each column is a wheel that only ever turns the way the number
// moved (9 → 10 rolls the units forward onto 0, it never spins back through
// 8…1), and a column turns only when the one to its right carries into it,
// a little later, so a carry reads as a ripple from right to left.
//
// Made for thumbs: tap − / + to step, hold to repeat faster and faster, or drag
// the number sideways toward + or − and flick it to glide a few more steps.
// Android buzzes lightly on each step. Tapping the number opens the keyboard:
// the real <input> is always under the digits (iOS only shows the keyboard
// when focus happens inside the tap itself), so typing, autofill and screen
// readers all see an ordinary numeric field. Works in RTL: − sits at the
// inline start, + at the end, and dragging toward + counts up.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type RollingCounterProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  /** How lively a digit lands, 0 (none) to 100. */
  bounce?: number;
  /** Delay between columns as a carry ripples left, in ms. */
  stagger?: number;
  /** Corner radius in px. */
  corner?: number;
  /** A light vibration on each step while touching (Android; iOS has no web vibration). */
  haptics?: boolean;
  disabled?: boolean;
  className?: string;
};

const DRAG_STEP_PX = 18;
const DRAG_SLOP_PX = 8;
const HOLD_DELAY_MS = 380;
const HOLD_FIRST_MS = 140;
const HOLD_FASTEST_MS = 45;
const MAX_FLING_STEPS = 8;
/** A column never spins more than this many digits for one change; bigger jumps start one turn away. */
const MAX_SPIN = 10;
const ROW_EM = 1.2;

const mod10 = (n: number) => ((n % 10) + 10) % 10;

/**
 * One odometer wheel. `position` is the number formed by this column and every
 * column to its left (for 1,234 the tens wheel sits at 123), so it rises by one
 * exactly when this digit carries. The strip holds 0–9 three times and shows
 * position mod 10 from the middle copy, so crossing 9 → 0 is seamless.
 */
function Wheel({ position, delay, bounce }: { position: number; delay: number; bounce: number }) {
  const reduce = useReducedMotion();
  const p = useMotionValue(position);
  const y = useTransform(p, (v) => `${-(mod10(v) + 10) * ROW_EM}em`);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) {
      p.set(position);
      return;
    }
    // A long jump (typed value) spins one full turn at most instead of whirring through every number.
    const from = p.get();
    if (Math.abs(position - from) > MAX_SPIN) p.jump(position - Math.sign(position - from) * MAX_SPIN);
    const controls = animate(p, position, {
      type: "spring",
      stiffness: 380,
      damping: 34 - bounce * 0.2,
      mass: 0.9,
      delay: delay / 1000,
      restDelta: 0.001,
    });
    return () => controls.stop();
  }, [position, delay, bounce, reduce, p]);

  return (
    <span className="relative inline-block h-[1.2em] w-[0.62em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col items-center will-change-transform" style={{ y }}>
        {Array.from({ length: 30 }, (_, n) => (
          <span key={n} className="flex h-[1.2em] items-center justify-center">{n % 10}</span>
        ))}
      </motion.span>
    </span>
  );
}

/** Rolling digits for a whole number. Columns are keyed from the right so a new place rolls in at the front. */
export function Odometer({ value, bounce = 45, stagger = 45, className }: { value: number; bounce?: number; stagger?: number; className?: string }) {
  const n = Math.abs(Math.trunc(value));
  const digits = String(n).length;
  const columns = Array.from({ length: digits }, (_, k) => digits - 1 - k); // place index, left to right
  return (
    <span dir="ltr" aria-hidden className={cn("inline-flex items-center tabular-nums leading-none", className)}>
      {value < 0 && <span>−</span>}
      {columns.map((place, i) => (
        <span key={`p${place}`} className="inline-flex items-center">
          {/* thousands separator before every third place from the right */}
          {i > 0 && (place + 1) % 3 === 0 && <span>,</span>}
          <Wheel position={Math.floor(n / 10 ** place)} delay={place * stagger} bounce={bounce} />
        </span>
      ))}
    </span>
  );
}

export function RollingCounter({
  value: controlled,
  defaultValue = 0,
  onChange,
  min = 0,
  max = 9999,
  step = 1,
  label = "Quantity",
  bounce = 45,
  stagger = 45,
  corner = 16,
  haptics = true,
  disabled,
  className,
}: RollingCounterProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));

  const live = useRef({ value, onChange, touch: false });
  live.current.value = value;
  live.current.onChange = onChange;

  const buzz = () => {
    if (haptics && live.current.touch && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(6);
  };
  /** Steps by `delta`; false when already at min or max (so a hold or drag stops there). */
  const nudge = (delta: number) => {
    const next = clamp(live.current.value + delta);
    if (next === live.current.value) return false;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
    buzz();
    return true;
  };

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);
  const commit = () => {
    const n = Number(draft.replace(/[^\d.-]/g, ""));
    if (draft.trim() !== "" && Number.isFinite(n)) {
      const next = clamp(n);
      setInner(next);
      onChange?.(next);
    }
    setEditing(false);
  };

  // ---- hold to repeat, accelerating ----------------------------------------
  const hold = useRef<{ timer?: number; delay: number; repeated: boolean }>({ delay: HOLD_FIRST_MS, repeated: false });
  const stopHold = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.timer = undefined;
  };
  useEffect(() => stopHold, []);
  const holdProps = (delta: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabled || e.button !== 0) return;
      live.current.touch = e.pointerType === "touch";
      stopHold();
      hold.current = { delay: HOLD_FIRST_MS, repeated: false };
      const tick = () => {
        hold.current.repeated = true;
        // At min or max the button disables itself and may never see pointerup: stop here.
        if (!nudge(delta)) return stopHold();
        hold.current.delay = Math.max(HOLD_FASTEST_MS, hold.current.delay * 0.84);
        hold.current.timer = window.setTimeout(tick, hold.current.delay);
      };
      hold.current.timer = window.setTimeout(tick, HOLD_DELAY_MS);
    },
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    // A tap (and Enter/Space) steps once; a hold has already stepped.
    onClick: () => {
      if (hold.current.repeated) hold.current.repeated = false;
      else nudge(delta);
    },
  });

  // ---- drag the number sideways; a flick glides on ----------------------------
  const drag = useRef<{ id: number; x: number; steps: number; active: boolean; sign: number; samples: { x: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || editing || (e.pointerType === "mouse" && e.button !== 0)) return;
    live.current.touch = e.pointerType === "touch";
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    drag.current = { id: e.pointerId, x: e.clientX, steps: 0, active: false, sign: rtl ? -1 : 1, samples: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) < DRAG_SLOP_PX) return;
      d.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.samples = [...d.samples.slice(-4), { x: e.clientX, t: e.timeStamp }];
    const steps = Math.trunc((dx * d.sign) / DRAG_STEP_PX);
    if (steps !== d.steps) {
      nudge((steps - d.steps) * step);
      d.steps = steps;
    }
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return; // a tap: the input underneath takes focus by itself
    e.preventDefault();
    // Velocity over the last few samples (px/ms); under one frame of samples gives no honest speed.
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const elapsed = last.t - first.t;
    if (elapsed >= 16 && elapsed < 160) {
      const velocity = ((last.x - first.x) * d.sign) / elapsed;
      const extra = Math.max(-MAX_FLING_STEPS, Math.min(MAX_FLING_STEPS, Math.trunc((velocity * 120) / DRAG_STEP_PX)));
      if (Math.abs(velocity) > 0.6 && extra !== 0) {
        // Glide the extra steps one by one so the digits keep rolling instead of jumping.
        let left = Math.abs(extra);
        const dir = Math.sign(extra) * step;
        const glide = (gap: number) => {
          if (left-- <= 0 || !nudge(dir)) return;
          window.setTimeout(() => glide(gap * 1.25), gap);
        };
        glide(28);
      }
    }
  };

  const button =
    "flex size-12 shrink-0 select-none touch-manipulation items-center justify-center text-foreground transition-[background-color,transform] duration-150 [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] hover:bg-muted active:scale-[0.92] active:bg-muted disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";
  return (
    <div
      role="group"
      aria-label={label}
      style={{ borderRadius: corner }}
      className={cn("flex h-12 w-56 select-none items-stretch overflow-hidden border bg-card shadow-card [-webkit-touch-callout:none]", disabled && "opacity-60", className)}
    >
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={disabled || value <= min} className={button} {...holdProps(-step)}>
        <Minus className="size-4" />
      </button>
      <div
        className={cn("relative min-w-0 flex-1 border-x", !disabled && !editing && "cursor-ew-resize touch-pan-y")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <input
          ref={input}
          aria-label={label}
          role="spinbutton"
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          inputMode="numeric"
          enterKeyHint="done"
          dir="ltr"
          disabled={disabled}
          value={editing ? draft : String(value)}
          onFocus={(e) => {
            setDraft(String(value));
            setEditing(true);
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            const k: Record<string, number> = { ArrowUp: step, ArrowDown: -step, PageUp: step * 10, PageDown: -step * 10 };
            if (e.key in k) {
              e.preventDefault();
              nudge(k[e.key]);
              setDraft(String(live.current.value));
            } else if (e.key === "Enter") e.currentTarget.blur();
            else if (e.key === "Escape") {
              setDraft(String(value));
              setEditing(false);
              e.currentTarget.blur();
            }
          }}
          className={cn(
            "size-full bg-transparent text-center text-lg font-semibold tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50",
            // At rest the field is see-through and the odometer draws the number on top of it.
            !editing && "text-transparent caret-transparent selection:bg-transparent",
          )}
        />
        {!editing && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-semibold">
            <Odometer value={value} bounce={bounce} stagger={stagger} />
          </span>
        )}
      </div>
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={disabled || value >= max} className={button} {...holdProps(step)}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}
