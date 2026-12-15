// Rolling counter: a number input between − and + whose digits roll like an
// odometer, each column carrying into the next with a small stagger. Tap a
// button to step, hold it to repeat faster and faster, or drag the number
// toward + or − and flick it to glide on. Tapping the number lets you type.
// The real <input> always sits under the digits, so typing, autofill and
// screen readers see an ordinary spin-button field. Works in RTL (− sits at
// the inline start, + at the end, and dragging toward + counts up).

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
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
  /** Delay between columns as they roll, in ms. */
  stagger?: number;
  /** Corner radius in px. */
  corner?: number;
  disabled?: boolean;
  className?: string;
};

const DRAG_STEP_PX = 18;
const DRAG_SLOP_PX = 8;
const HOLD_DELAY_MS = 380;
const HOLD_FIRST_MS = 140;
const HOLD_FASTEST_MS = 40;
const MAX_FLING_STEPS = 8;

/** One column of the odometer: a strip 0–9 that slides to the current digit. */
function DigitColumn({ digit, delay, bounce }: { digit: number; delay: number; bounce: number }) {
  return (
    <span className="relative inline-block h-[1.2em] w-[0.62em] overflow-hidden">
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col items-center"
        initial={false}
        animate={{ y: `${-digit * 1.2}em` }}
        transition={{ type: "spring", stiffness: 320, damping: 26 - bounce * 0.16, delay: delay / 1000 }}
      >
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n} className="flex h-[1.2em] items-center">{n}</span>
        ))}
      </motion.span>
    </span>
  );
}

/** The rolling digits for a whole number; columns are keyed from the right so new places roll in. */
export function Odometer({ value, bounce = 45, stagger = 45, className }: { value: number; bounce?: number; stagger?: number; className?: string }) {
  const text = Math.abs(Math.trunc(value)).toLocaleString("en-US");
  const chars = text.split("");
  let digitIndex = chars.filter((c) => /\d/.test(c)).length;
  return (
    <span dir="ltr" className={cn("inline-flex items-center tabular-nums leading-none", className)} aria-hidden>
      {value < 0 && <span>−</span>}
      {chars.map((c, i) => {
        if (!/\d/.test(c)) return <span key={`sep-${chars.length - i}`}>{c}</span>;
        digitIndex -= 1;
        // Rightmost column moves first; each place to its left follows a little later.
        return <DigitColumn key={`d-${chars.length - i}`} digit={Number(c)} delay={digitIndex * stagger} bounce={bounce} />;
      })}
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
  disabled,
  className,
}: RollingCounterProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));

  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const nudge = (delta: number) => {
    const next = clamp(live.current.value + delta);
    if (next === live.current.value) return false;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
    return true;
  };
  const set = (n: number) => {
    const next = clamp(n);
    setInner(next);
    onChange?.(next);
  };

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // Hold to repeat, accelerating.
  const hold = useRef<{ timer?: number; delay: number; repeated: boolean }>({ delay: HOLD_FIRST_MS, repeated: false });
  const stopHold = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.timer = undefined;
  };
  useEffect(() => stopHold, []);
  const holdProps = (delta: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabled || e.button !== 0) return;
      stopHold();
      hold.current = { delay: HOLD_FIRST_MS, repeated: false };
      const tick = () => {
        hold.current.repeated = true;
        if (!nudge(delta)) return stopHold();
        hold.current.delay = Math.max(HOLD_FASTEST_MS, hold.current.delay * 0.82);
        hold.current.timer = window.setTimeout(tick, hold.current.delay);
      };
      hold.current.timer = window.setTimeout(tick, HOLD_DELAY_MS);
    },
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      if (hold.current.repeated) hold.current.repeated = false;
      else nudge(delta);
    },
  });

  // Drag the number sideways; a flick glides on a few steps.
  const drag = useRef<{ id: number; x: number; steps: number; active: boolean; sign: number; samples: { x: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || editing || (e.pointerType === "mouse" && e.button !== 0)) return;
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
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.active) {
      // A tap on the number: type a value.
      setDraft(String(value));
      setEditing(true);
      requestAnimationFrame(() => input.current?.select());
      return;
    }
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const elapsed = last.t - first.t;
    if (elapsed >= 16 && elapsed < 160) {
      const velocity = ((last.x - first.x) * d.sign) / elapsed;
      const extra = Math.max(-MAX_FLING_STEPS, Math.min(MAX_FLING_STEPS, Math.trunc((velocity * 120) / DRAG_STEP_PX)));
      if (Math.abs(velocity) > 0.6 && extra !== 0) nudge(extra * step);
    }
  };

  const commit = () => {
    const n = Number(draft.replace(/[^\d.-]/g, ""));
    if (draft.trim() !== "" && Number.isFinite(n)) set(n);
    setEditing(false);
  };

  const button = "flex size-12 shrink-0 select-none touch-manipulation items-center justify-center text-foreground transition-colors hover:bg-muted active:bg-muted disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";
  return (
    <div
      role="group"
      aria-label={label}
      style={{ borderRadius: corner }}
      className={cn("flex h-12 w-56 items-stretch overflow-hidden border bg-card shadow-card", disabled && "opacity-60", className)}
    >
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={disabled || value <= min} className={button} {...holdProps(-step)}>
        <Minus className="size-4" />
      </button>
      <div
        className={cn("relative flex min-w-0 flex-1 items-center justify-center border-x text-lg font-semibold", !disabled && !editing && "cursor-ew-resize touch-pan-y")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      >
        {editing ? (
          <input
            ref={input}
            aria-label={label}
            inputMode="numeric"
            dir="ltr"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") setEditing(false);
            }}
            className="size-full bg-transparent text-center outline-none"
          />
        ) : (
          <>
            <Odometer value={value} bounce={bounce} stagger={stagger} />
            {/* The spin button screen readers and keyboards use; the digits above are decoration. */}
            <span
              role="spinbutton"
              tabIndex={disabled ? -1 : 0}
              aria-label={label}
              aria-valuenow={value}
              aria-valuemin={min}
              aria-valuemax={max}
              className="absolute inset-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
              onKeyDown={(e) => {
                const k: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 10, PageDown: -step * 10 };
                if (e.key in k) {
                  e.preventDefault();
                  nudge(k[e.key]);
                } else if (e.key === "Home") set(min);
                else if (e.key === "End") set(max);
                else if (e.key === "Enter") {
                  setDraft(String(value));
                  setEditing(true);
                  requestAnimationFrame(() => input.current?.select());
                }
              }}
            />
          </>
        )}
      </div>
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={disabled || value >= max} className={button} {...holdProps(step)}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}
