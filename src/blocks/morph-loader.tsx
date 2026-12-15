// Morph loader: one shape that keeps changing its mind: rounded square,
// circle, diamond, leaf, and back, turning a quarter each time with a little
// anticipation and overshoot, while its colour drifts between two theme
// colours. A faint afterimage trails a beat behind. It turns clockwise, and
// counter-clockwise in RTL. It is a role="status" element with a hidden label;
// with reduced motion it rests as a rounded square.

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type MorphLoaderProps = {
  /** Size in px. */
  size?: number;
  /** Seconds for the full round of shapes. */
  duration?: number;
  /** Anticipation and overshoot on each change, 0–100. */
  snap?: number;
  /** Show the trailing afterimage. */
  ghost?: boolean;
  label?: string;
  className?: string;
};

// Every radius is written with four values so the steps interpolate cleanly.
const RADII = ["22% 22% 22% 22%", "50% 50% 50% 50%", "12% 12% 12% 12%", "50% 6% 50% 6%", "22% 22% 22% 22%"];
const ROTATE = [0, 90, 225, 270, 360];
const SCALE = [1, 0.8, 0.78, 0.92, 1];

export function MorphLoader({ size = 44, duration = 3.2, snap = 50, ghost = true, label = "Loading", className }: MorphLoaderProps) {
  const reduce = useReducedMotion();
  const k = (snap / 100) * 0.55;
  // A cubic curve that dips back before it goes, then overshoots a touch.
  const ease: [number, number, number, number] = [0.65, -k, 0.35, 1 + k];
  const segments = RADII.length - 1;
  const transition = { duration, repeat: Infinity, ease: Array(segments).fill(ease), times: RADII.map((_, i) => i / segments) };

  const layer = (extra: string, delay: number) => (
    <motion.span
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", extra)}
      style={{ borderRadius: RADII[0] }}
      animate={reduce ? undefined : { borderRadius: RADII, rotate: ROTATE, scale: SCALE }}
      transition={{ ...transition, delay }}
    >
      <span className="absolute inset-0 bg-primary" />
      <motion.span
        className="absolute inset-0 bg-chart-2"
        style={{ opacity: 0 }}
        animate={reduce ? undefined : { opacity: [0, 0.9, 0.2, 0.7, 0] }}
        transition={{ ...transition, ease: "easeInOut", delay }}
      />
    </motion.span>
  );

  return (
    <span role="status" className={cn("relative inline-flex rtl:-scale-x-100", className)} style={{ width: size, height: size }}>
      <span className="sr-only">{label}</span>
      {ghost && !reduce && layer("opacity-25 blur-[1px]", duration * 0.035)}
      {layer("shadow-card", 0)}
    </span>
  );
}
