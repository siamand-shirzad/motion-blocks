// Tape: a pocket tape measure. Grab the hook and pull the blade out of the
// case; the ticks slide out with it and the readout counts the length. Let go
// and the spring reels the blade back in with a snap that kicks the case,
// unless the lock is on, in which case it holds the length. The hook is a real
// slider (role="slider"): arrow keys extend or retract by one tick, Page keys
// by ten, Home reels it in; keyboard steps hold their length without the lock. The blade grows toward the inline end, so it pulls
// left in RTL; the digits stay left-to-right.

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, useReducedMotion } from "motion/react";
import { Lock, LockOpen } from "lucide-react";

import { cn } from "@/lib/cn";

export type TapeUnit = "cm" | "in";

export type TapeProps = {
  unit?: TapeUnit;
  /** Start with the lock on, so the blade stays out. */
  defaultLocked?: boolean;
  /** How hard the blade snaps home, 0 (gentle) to 100 (snappy). */
  snap?: number;
  onMeasure?: (value: number, unit: TapeUnit) => void;
  className?: string;
};

const SCALE: Record<TapeUnit, { px: number; minor: number; label: number; max: number }> = {
  cm: { px: 8, minor: 0.5, label: 5, max: 30 },
  in: { px: 20, minor: 0.25, label: 1, max: 12 },
};

export function Tape({ unit = "cm", defaultLocked = false, snap = 55, onMeasure, className }: TapeProps) {
  const root = useRef<HTMLDivElement>(null);
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  const s = SCALE[unit];
  const maxPx = s.max * s.px;
  // Imperative animations ignore MotionConfig, so honour reduced motion here: jump instead of animating.
  const reduce = useReducedMotion();
  const motionOr = <T,>(o: T) => (reduce ? { type: false as const } : o);
  const ext = useMotionValue(0);
  const kick = useMotionValue(0);
  const [locked, setLocked] = useState(defaultLocked);
  const [value, setValue] = useState(0);
  useMotionValueEvent(ext, "change", (v) => setValue(Math.max(0, Math.round(v / s.px / s.minor) * s.minor)));
  const hookX = useTransform(ext, (v) => v * sign);
  useEffect(() => () => ext.stop(), [ext]);

  const reelIn = () => {
    animate(ext, 0, motionOr({ type: "spring", stiffness: 140 + snap * 3, damping: 22 - snap * 0.06, restDelta: 0.5 })).then(() => {
      animate(kick, [0, -7 * sign, 4 * sign, -1.5 * sign, 0], motionOr({ duration: 0.35 }));
    });
  };
  const release = () => {
    onMeasure?.(Math.round(ext.get() / s.px / s.minor) * s.minor, unit);
    if (!locked) reelIn();
  };
  // Changing the unit resets the blade.
  useEffect(() => {
    ext.set(0);
  }, [unit, ext]);

  const drag = useRef<{ id: number; x: number; start: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    ext.stop();
    drag.current = { id: e.pointerId, x: e.clientX, start: ext.get() };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = d.start + (e.clientX - d.x) * sign;
    // Resist a little past the end of the blade.
    ext.set(raw < 0 ? 0 : raw > maxPx ? maxPx + (raw - maxPx) * 0.15 : raw);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (ext.get() > maxPx) animate(ext, maxPx, motionOr({ type: "spring", stiffness: 500, damping: 30 }));
    release();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = s.minor * s.px;
    const fwd = sign > 0 ? "ArrowRight" : "ArrowLeft";
    const back = sign > 0 ? "ArrowLeft" : "ArrowRight";
    const deltas: Record<string, number> = { [fwd]: step, ArrowUp: step, [back]: -step, ArrowDown: -step, PageUp: step * 10, PageDown: -step * 10 };
    let next: number | null = null;
    if (e.key in deltas) next = ext.get() + deltas[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = maxPx;
    if (next === null) return;
    e.preventDefault();
    // Keyboard steps hold their length (there is no "letting go"); Home reels it in.
    const to = Math.max(0, Math.min(maxPx, next));
    animate(ext, to, motionOr({ type: "spring", stiffness: 500, damping: 35 }));
    onMeasure?.(Math.round(to / s.px / s.minor) * s.minor, unit);
  };

  const labels = Array.from({ length: Math.floor(s.max / s.label) }, (_, i) => (i + 1) * s.label);
  const gradDir = sign > 0 ? "to right" : "to left";
  const tick = "color-mix(in oklch, var(--foreground) 70%, transparent)";
  const display = unit === "cm" ? value.toFixed(1) : value.toFixed(2);

  return (
    <div ref={root} className={cn("flex flex-col items-start gap-3", className)} style={{ width: 64 + maxPx + 24 }}>
      <p className="ms-1 text-sm text-muted-foreground" aria-hidden>
        <span dir="ltr" className="inline-block text-2xl font-semibold tabular-nums text-foreground">{display}</span> {unit}
      </p>
      <div className="relative flex items-center">
        {/* Case */}
        <motion.div style={{ rotate: kick }} className="relative z-10 flex size-16 shrink-0 items-center justify-center rounded-2xl bg-warning shadow-raised">
          <div className="size-9 rounded-full border-4 border-foreground/15 bg-warning" style={{ boxShadow: "inset 0 2px 4px oklch(0 0 0 / 0.2)" }} />
          <button
            type="button"
            aria-pressed={locked}
            aria-label="Lock blade"
            onClick={() => {
              setLocked((l) => !l);
              if (locked) reelIn();
            }}
            className="absolute -top-3 end-1 flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className={cn("flex size-6 items-center justify-center rounded-full border bg-card shadow-card transition-colors", locked && "bg-foreground text-background")}>
              {locked ? <Lock className="size-3" aria-hidden /> : <LockOpen className="size-3" aria-hidden />}
            </span>
          </button>
        </motion.div>

        {/* Blade: a fixed strip of ticks, revealed by a growing window. */}
        <motion.div className="relative -ms-1 h-6 overflow-hidden rounded-e-sm" style={{ width: ext }}>
          <div
            className="absolute inset-y-0 start-0 bg-warning/70"
            style={{
              width: maxPx + 20,
              backgroundImage: `repeating-linear-gradient(${gradDir}, ${tick} 0 1px, transparent 1px ${s.px * s.minor}px), repeating-linear-gradient(${gradDir}, ${tick} 0 1.5px, transparent 1.5px ${s.px}px)`,
              backgroundSize: `100% 28%, 100% 50%`,
              backgroundRepeat: "no-repeat",
              backgroundPosition: sign > 0 ? "4px 0, 4px 0" : "calc(100% - 4px) 0, calc(100% - 4px) 0",
            }}
          >
            {labels.map((l) => (
              <span key={l} dir="ltr" className="absolute bottom-0.5 -translate-x-1/2 text-[9px] font-semibold tabular-nums leading-none text-foreground/80 rtl:translate-x-1/2" style={{ insetInlineStart: 4 + l * s.px }}>
                {l}
              </span>
            ))}
          </div>
        </motion.div>

        {/* Hook: the handle you pull, and the slider for keyboards. */}
        <motion.div
          role="slider"
          tabIndex={0}
          aria-label={`Tape length in ${unit === "cm" ? "centimetres" : "inches"}`}
          aria-valuemin={0}
          aria-valuemax={s.max}
          aria-valuenow={value}
          aria-valuetext={`${display} ${unit}`}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{ x: hookX, insetInlineStart: 40 }}
          className="absolute top-1/2 z-20 flex h-12 w-10 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
        >
          <span className="h-9 w-2 rounded-sm bg-foreground/80 shadow-card" />
        </motion.div>
      </div>
      <p className="ms-1 text-xs text-muted-foreground">{locked ? "Locked · press the lock to reel in" : "Pull the hook · locks with the button"}</p>
    </div>
  );
}
