// iOS stepper: the − | + capsule of iOS 26, in Liquid Glass. Pressing a half
// squeezes the capsule a touch and a liquid highlight flows to that half: its
// leading edge runs ahead on a stiff spring while the trailing edge follows
// on a softer one, so it stretches in the direction of travel and then
// settles. The number rolls up or down to match. Hold to repeat, faster and
// faster. At a limit the capsule gives a little rubber "bonk" toward the
// pressed side and that half dims. Both halves are real buttons (with
// accessible names and disabled at the limits) and the group exposes the
// current value; arrow keys on either half step it too. − sits at the inline
// start, so it mirrors in RTL.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type AnimationPlaybackControls } from "motion/react";
import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type IosStepperProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  /** How far the highlight stretches as it flows, 0 (rigid) to 100. */
  stretch?: number;
  /** How far a press squeezes the capsule, 0 to 12 (%). */
  squeeze?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const W = 100;
const H = 40;
const HOLD_DELAY_MS = 400;
const HOLD_FIRST_MS = 150;
const HOLD_FASTEST_MS = 45;

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(12px) saturate(200%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.03 0.05" numOctaves={1} seed={6} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="1.5" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

export function IosStepper({
  value: controlled,
  defaultValue = 2,
  onChange,
  min = 0,
  max = 10,
  step = 1,
  label = "Guests",
  stretch = 60,
  squeeze = 5,
  refraction = 10,
  className,
}: IosStepperProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const root = useRef<HTMLDivElement>(null);
  const [sign, setSign] = useState(1);
  const [dir, setDir] = useState(1);
  const [pressed, setPressed] = useState<-1 | 1 | null>(null);
  const live = useRef({ value, onChange });
  live.current = { value, onChange };

  useEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  // Liquid highlight: two edges on different springs; the one in the direction of travel leads.
  const lead = { stiffness: 700, damping: 40 };
  const trail = reduce ? lead : { stiffness: 700 - stretch * 5.2, damping: 40 - stretch * 0.18 };
  const left = useMotionValue(0);
  const right = useMotionValue(W / 2);
  const [leftCfg, setLeftCfg] = useState(lead);
  const [rightCfg, setRightCfg] = useState(lead);
  const lSpring = useSpring(left, leftCfg);
  const rSpring = useSpring(right, rightCfg);
  const lozengeW = useTransform(() => Math.max(H, rSpring.get() - lSpring.get()));

  // The capsule's own squeeze and limit "bonk".
  const nudgeX = useMotionValue(0);
  const bonkAnim = useRef<AnimationPlaybackControls | null>(null);

  const flowTo = (half: -1 | 1) => {
    // Physical position of the pressed half (− is at the inline start).
    const physicalRight = half * sign > 0;
    const [l, r] = physicalRight ? [W / 2, W] : [0, W / 2];
    const movingRight = l > lSpring.get();
    setRightCfg(movingRight ? lead : trail);
    setLeftCfg(movingRight ? trail : lead);
    left.set(l);
    right.set(r);
  };

  const nudge = (delta: number) => {
    const next = Math.min(max, Math.max(min, live.current.value + delta));
    if (next === live.current.value) {
      // At the limit: a quick rubber stretch toward the press, then back.
      bonkAnim.current?.stop();
      if (!reduce) bonkAnim.current = animate(nudgeX, 0, { type: "spring", stiffness: 600, damping: 12, velocity: Math.sign(delta) * sign * 260 });
      return false;
    }
    setDir(Math.sign(delta));
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
    return true;
  };

  const hold = useRef<{ timer?: number; delay: number; repeated: boolean }>({ delay: HOLD_FIRST_MS, repeated: false });
  const stopHold = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.timer = undefined;
    setPressed(null);
  };
  useEffect(
    () => () => {
      window.clearTimeout(hold.current.timer);
      bonkAnim.current?.stop();
    },
    [],
  );

  const half = (h: -1 | 1) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      window.clearTimeout(hold.current.timer);
      setPressed(h);
      flowTo(h);
      hold.current = { delay: HOLD_FIRST_MS, repeated: false };
      const tick = () => {
        hold.current.repeated = true;
        if (!nudge(h * step)) return;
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
      else nudge(h * step);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const k: Record<string, number> = { ArrowUp: 1, ArrowRight: sign, ArrowDown: -1, ArrowLeft: -sign };
      if (!(e.key in k)) return;
      e.preventDefault();
      flowTo(k[e.key] > 0 ? 1 : -1);
      nudge(k[e.key] * step);
    },
    onFocus: () => flowTo(h),
  });

  const halfBtn =
    "relative z-10 flex h-full flex-1 items-center justify-center rounded-full text-foreground transition-opacity aria-disabled:opacity-30 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";

  return (
    <div ref={root} role="group" aria-label={`${label}: ${value}`} className={cn("flex items-center gap-3", className)}>
      {glass.svg}
      <span className="relative h-6 min-w-8 overflow-hidden text-end text-base font-semibold tabular-nums" dir="ltr" aria-live="polite">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.span
            key={value}
            custom={dir}
            className="block"
            variants={{
              enter: (d: number) => ({ y: d > 0 ? 18 : -18, opacity: 0, filter: "blur(2px)" }),
              center: { y: 0, opacity: 1, filter: "blur(0px)" },
              exit: (d: number) => ({ y: d > 0 ? -18 : 18, opacity: 0, filter: "blur(2px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <motion.div
        style={{ width: W, height: H, x: nudgeX, ...glass.style }}
        animate={{ scale: pressed ? 1 - squeeze / 100 : 1, scaleX: pressed ? 1 + squeeze / 200 : 1 }}
        transition={{ type: "spring", stiffness: 600, damping: 24 }}
        className="relative flex items-center rounded-full bg-[color-mix(in_oklab,var(--card)_50%,transparent)] shadow-[inset_0_1px_0_color-mix(in_oklab,var(--card)_90%,transparent),inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_8%,transparent),0_6px_16px_-8px_color-mix(in_oklab,var(--foreground)_40%,transparent)]"
      >
        {/* Liquid highlight, physically positioned (it is mirrored by flowTo). */}
        <motion.span
          aria-hidden
          className="absolute left-0 top-0 rounded-full bg-[color-mix(in_oklab,var(--foreground)_14%,transparent)]"
          style={{ x: lSpring, width: lozengeW, height: H }}
          animate={{ opacity: pressed ? 1 : 0 }}
          transition={{ duration: pressed ? 0.05 : 0.35 }}
        />
        <span aria-hidden className="absolute inset-y-2 start-1/2 w-px bg-[color-mix(in_oklab,var(--foreground)_15%,transparent)]" />
        <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} aria-disabled={value <= min} className={halfBtn} {...half(-1)}>
          <Minus className="size-4" strokeWidth={2.5} />
        </button>
        <button type="button" aria-label={`Increase ${label.toLowerCase()}`} aria-disabled={value >= max} className={halfBtn} {...half(1)}>
          <Plus className="size-4" strokeWidth={2.5} />
        </button>
      </motion.div>
    </div>
  );
}
