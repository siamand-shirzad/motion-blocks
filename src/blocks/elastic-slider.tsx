// Elastic slider: a single-value slider made of rubber. Drag past either end
// and the track stretches after the pointer with growing resistance, thinning
// as it goes and nudging the end icon; let go and it snaps back with a wobble.
// The thumb-less bar grows thicker while held, so the whole track is the
// handle. It is a role="slider" with arrows, PageUp/PageDown, Home and End;
// pressing against an end with the keyboard gives a small stretch too. Mirrors
// in RTL (the stretch follows the pointer, the arrows follow the reading side).

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Volume, Volume2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type ElasticSliderProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Furthest the track stretches past an end, in px. */
  stretch?: number;
  /** How much it wobbles when let go, 0 (none) to 100. */
  bounce?: number;
  label?: string;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  disabled?: boolean;
  className?: string;
};

export function ElasticSlider({
  value: controlled,
  defaultValue = 50,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  stretch = 36,
  bounce = 55,
  label = "Volume",
  startIcon = <Volume className="size-4" />,
  endIcon = <Volume2 className="size-4" />,
  disabled,
  className,
}: ElasticSliderProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const reduce = useReducedMotion();

  // Signed overshoot in px along the reading direction: negative past the start, positive past the end.
  const over = useMotionValue(0);
  const [held, setHeld] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const rtl = useRef(false);

  const stretchRef = useRef(stretch);
  stretchRef.current = stretch;
  const width = () => track.current?.getBoundingClientRect().width ?? 200;
  // Stretch the track from its far end: scale + shift so the near end stays put.
  const scaleX = useTransform(over, (o) => 1 + Math.abs(o) / width());
  const scaleY = useTransform(over, (o) => 1 - Math.min(0.45, Math.abs(o) / (stretchRef.current * 2.4 || 1)));
  const shift = useTransform(over, (o) => {
    if (o === 0) return 0;
    const px = Math.abs(o) / 2;
    // Past the end the track grows toward the end side; past the start, toward the start side.
    const towardEnd = o > 0;
    return (towardEnd !== rtl.current ? 1 : -1) * px;
  });
  const startNudge = useTransform(over, (o) => (o < 0 ? Math.abs(o) * 0.6 : 0) * (rtl.current ? 1 : -1));
  const endNudge = useTransform(over, (o) => (o > 0 ? o * 0.6 : 0) * (rtl.current ? -1 : 1));
  const startScale = useTransform(over, (o) => (o < 0 ? 1 + Math.min(0.35, Math.abs(o) / 80) : 1));
  const endScale = useTransform(over, (o) => (o > 0 ? 1 + Math.min(0.35, o / 80) : 1));

  const ratio = max === min ? 0 : (value - min) / (max - min);
  const snap = (n: number) => Math.min(max, Math.max(min, Math.round((n - min) / step) * step + min));
  const set = (n: number) => {
    const next = snap(n);
    if (next === live.current.value) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };
  const release = () => {
    if (reduce) over.jump(0);
    else animate(over, 0, { type: "spring", stiffness: 420, damping: 30 - bounce * 0.24, velocity: 0 });
  };
  const rubber = (px: number) => Math.sign(px) * stretch * (1 - Math.exp(-Math.abs(px) / (stretch * 3 || 1)));

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    rtl.current = getComputedStyle(e.currentTarget).direction === "rtl";
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    setHeld(true);
    onPointerMove(e, true);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>, force = false) => {
    if (!held && !force) return;
    const el = track.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let px = e.clientX - r.left;
    if (rtl.current) px = r.width - px;
    set(min + Math.min(1, Math.max(0, px / r.width)) * (max - min));
    const beyond = px < 0 ? px : px > r.width ? px - r.width : 0;
    if (reduce) return;
    over.stop();
    over.set(rubber(beyond));
  };
  const onPointerUp = () => {
    setHeld(false);
    release();
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const isRtl = getComputedStyle(e.currentTarget).direction === "rtl";
    rtl.current = isRtl;
    const big = Math.max(step, (max - min) / 10);
    const moves: Record<string, number> = { ArrowUp: step, ArrowDown: -step, ArrowRight: isRtl ? -step : step, ArrowLeft: isRtl ? step : -step, PageUp: big, PageDown: -big };
    let target: number;
    if (e.key in moves) target = live.current.value + moves[e.key];
    else if (e.key === "Home") target = min;
    else if (e.key === "End") target = max;
    else return;
    e.preventDefault();
    // Pushing against an end gives a little rubbery tug.
    if (!reduce && (target < min || target > max)) {
      animate(over, [0, target < min ? -stretch * 0.35 : stretch * 0.35, 0], { duration: 0.45, ease: "easeOut" });
    }
    set(target);
  };

  return (
    <div className={cn("flex w-full max-w-xs items-center gap-3 select-none", disabled && "opacity-60", className)}>
      <motion.span aria-hidden className="text-muted-foreground" style={{ x: startNudge, scale: startScale }}>
        {startIcon}
      </motion.span>
      <div
        ref={track}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-disabled={disabled || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => onPointerMove(e)}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className={cn("group relative flex h-10 flex-1 touch-none items-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", !disabled && "cursor-grab active:cursor-grabbing")}
      >
        <motion.div className="relative w-full" style={{ scaleX, scaleY, x: shift }}>
          <motion.div
            className="relative w-full overflow-hidden rounded-full bg-muted"
            animate={{ height: held ? 14 : 8 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          >
            <div className="absolute inset-y-0 start-0 rounded-full bg-primary transition-[width] duration-75" style={{ width: `${ratio * 100}%` }} />
          </motion.div>
        </motion.div>
      </div>
      <motion.span aria-hidden className="text-muted-foreground" style={{ x: endNudge, scale: endScale }}>
        {endIcon}
      </motion.span>
    </div>
  );
}
