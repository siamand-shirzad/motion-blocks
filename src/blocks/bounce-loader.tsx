// Bounce loader: little balls that bounce in turn, squashing as they land and
// stretching as they leave the floor, each with a shadow that tightens as the
// ball rises. The bounce passes along the row from the inline start, so it
// runs the other way in RTL. It is a role="status" element with a hidden
// label; with reduced motion the balls rest on the floor.

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type BounceLoaderProps = {
  /** Number of balls, 1–5. */
  count?: number;
  /** Ball diameter in px. */
  size?: number;
  /** Bounce height in px. */
  height?: number;
  /** Seconds per bounce. */
  duration?: number;
  /** How much the balls squash on landing, 0–100. */
  squash?: number;
  label?: string;
  className?: string;
};

const COLORS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

export function BounceLoader({ count = 3, size = 14, height = 32, duration = 0.9, squash = 50, label = "Loading", className }: BounceLoaderProps) {
  const reduce = useReducedMotion();
  const n = Math.min(5, Math.max(1, Math.round(count)));
  const s = (squash / 100) * 0.45;
  const times = [0, 0.12, 0.5, 0.88, 1];
  const ease = ["easeOut", "easeOut", "easeIn", "easeIn"] as const;

  return (
    <span role="status" className={cn("inline-flex items-end", className)} style={{ gap: size * 0.9, height: height + size + 6 }}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: n }, (_, i) => {
        const timing = { duration, times, ease: [...ease], repeat: Infinity, delay: (i * duration) / (n + 1) };
        return (
          <span key={i} aria-hidden className="relative flex flex-col items-center" style={{ width: size }}>
            <motion.span
              className={cn("block origin-bottom rounded-full", COLORS[i % COLORS.length])}
              style={{ width: size, height: size, scaleX: reduce ? 1 + s * 0.5 : 1 + s, scaleY: reduce ? 1 - s * 0.5 : 1 - s }}
              animate={
                reduce
                  ? undefined
                  : {
                      y: [0, -height * 0.18, -height, -height * 0.18, 0],
                      scaleX: [1 + s, 1 - s * 0.35, 1, 1 - s * 0.35, 1 + s],
                      scaleY: [1 - s, 1 + s * 0.4, 1, 1 + s * 0.4, 1 - s],
                    }
              }
              transition={timing}
            />
            <motion.span
              className="mt-1 block h-1 rounded-full bg-foreground/15"
              style={{ width: size * 1.1 }}
              animate={reduce ? undefined : { scaleX: [1, 0.8, 0.45, 0.8, 1], opacity: [1, 0.8, 0.35, 0.8, 1] }}
              transition={timing}
            />
          </span>
        );
      })}
    </span>
  );
}
