// Ink bloom: a toggle button that fills with ink from the exact spot you
// press. A main drop spreads while a few satellite droplets bead around it
// and merge, held together by a gooey SVG filter, until the ink covers the
// button and the label flips. Press again and the ink drains back into the
// new press point. It is a real <button> with aria-pressed; from the keyboard
// the ink starts at the centre. Reduced motion swaps the bloom for a quick
// fade.

import { useId, useMemo, useRef, useState, type ComponentType, type MouseEvent as ReactMouseEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type InkBloomProps = {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  label?: string;
  pressedLabel?: string;
  icon?: ComponentType<{ className?: string }>;
  pressedIcon?: ComponentType<{ className?: string }>;
  /** How long the ink takes to cover the button, in ms. */
  duration?: number;
  /** Satellite droplets around the main drop, 0–6. */
  droplets?: number;
  /** How strongly drops melt into each other, 0–100. */
  goo?: number;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

type Origin = { x: number; y: number; seed: number };

export function InkBloom({
  pressed: controlled,
  defaultPressed = false,
  onPressedChange,
  label = "Follow",
  pressedLabel = "Following",
  icon: Icon = Plus,
  pressedIcon: PressedIcon = Check,
  duration = 650,
  droplets = 4,
  goo = 60,
  corner = 999,
  className,
}: InkBloomProps) {
  const [inner, setInner] = useState(defaultPressed);
  const on = controlled ?? inner;
  const reduce = useReducedMotion();
  const button = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ w: 160, h: 48 });
  const [origin, setOrigin] = useState<Origin>({ x: 80, y: 24, seed: 1 });
  const filterId = `ink-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const press = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const keyboard = e.detail === 0;
    setSize({ w: r.width, h: r.height });
    setOrigin({ x: keyboard ? r.width / 2 : e.clientX - r.left, y: keyboard ? r.height / 2 : e.clientY - r.top, seed: Math.random() });
    const next = !on;
    setInner(next);
    onPressedChange?.(next);
  };

  // The main drop has to reach the farthest corner from the press point.
  const reach = Math.max(
    Math.hypot(origin.x, origin.y),
    Math.hypot(size.w - origin.x, origin.y),
    Math.hypot(origin.x, size.h - origin.y),
    Math.hypot(size.w - origin.x, size.h - origin.y),
  ) + 6;

  // Satellite droplets sit at stable pseudo-random angles around the press point.
  const drops = useMemo(() => {
    const n = Math.max(0, Math.min(6, Math.round(droplets)));
    return Array.from({ length: n }, (_, i) => {
      const a = origin.seed * 6.283 + (i / Math.max(1, n)) * 6.283 + Math.sin(i * 12.9 + origin.seed * 40) * 0.6;
      const dist = 14 + ((Math.sin(i * 78.2 + origin.seed * 91) + 1) / 2) * 18;
      return { x: origin.x + Math.cos(a) * dist, y: origin.y + Math.sin(a) * dist, r: 7 + ((i * 37) % 6) };
    });
  }, [droplets, origin]);

  const s = duration / 1000;
  const blur = 2 + (goo / 100) * 7;
  const Current = on ? PressedIcon : Icon;

  return (
    <button
      ref={button}
      type="button"
      aria-pressed={on}
      onClick={press}
      style={{ borderRadius: corner }}
      className={cn(
        "relative isolate inline-flex h-12 min-w-40 items-center justify-center overflow-hidden border bg-card px-6 text-sm font-semibold shadow-card outline-none select-none touch-manipulation transition-[transform,box-shadow] duration-150 active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <svg aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full overflow-visible">
        <defs>
          <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="b" />
            <feColorMatrix in="b" mode="matrix" values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${10 + goo / 5} -${4 + goo / 20}`} />
          </filter>
        </defs>
        {reduce ? (
          <motion.rect width="100%" height="100%" fill="var(--primary)" initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.2 }} />
        ) : (
          <g filter={`url(#${filterId})`} fill="var(--primary)">
            <motion.circle
              cx={origin.x}
              cy={origin.y}
              initial={false}
              animate={{ r: on ? reach : 0 }}
              transition={on ? { duration: s, ease: [0.3, 0.9, 0.35, 1], delay: s * 0.08 } : { duration: s * 0.7, ease: [0.6, 0, 0.8, 0.4] }}
            />
            {drops.map((d, i) => (
              <motion.circle
                key={i}
                cx={d.x}
                cy={d.y}
                initial={false}
                animate={{ r: on ? [0, d.r, d.r * 1.6] : 0 }}
                transition={on ? { duration: s * 0.9, times: [0, 0.35, 1], delay: i * s * 0.04 } : { duration: s * 0.35, delay: s * 0.2 }}
              />
            ))}
          </g>
        )}
      </svg>
      <span className="relative flex items-center gap-2 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={on ? "on" : "off"}
            className={cn("flex items-center gap-2 transition-colors", on ? "text-primary-foreground" : "text-foreground")}
            style={{ transitionDuration: `${duration * 0.4}ms`, transitionDelay: on ? `${duration * 0.25}ms` : "0ms" }}
            initial={{ y: 14, opacity: 0, filter: "blur(4px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -14, opacity: 0, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 30, delay: on ? s * 0.25 : 0 }}
          >
            <Current className="size-4" />
            {on ? pressedLabel : label}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}
