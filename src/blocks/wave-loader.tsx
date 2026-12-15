// Wave loader: a row of bars that rise and fall like a sound meter, the crest
// travelling along the row. "mirror" grows bars from the middle (an audio
// waveform); "floor" grows them from the bottom (an equaliser). The wave runs
// from the inline start, so it reverses in RTL. It is a role="status" element
// with a hidden label; with reduced motion it rests as a still wave shape.

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type WaveLoaderProps = {
  /** Number of bars, 3–24. */
  bars?: number;
  /** Tallest bar in px. */
  height?: number;
  /** Seconds for the crest to travel once. */
  duration?: number;
  anchor?: "mirror" | "floor";
  label?: string;
  className?: string;
};

export function WaveLoader({ bars = 9, height = 40, duration = 1.1, anchor = "mirror", label = "Loading", className }: WaveLoaderProps) {
  const reduce = useReducedMotion();
  const n = Math.min(24, Math.max(3, Math.round(bars)));
  const width = Math.max(3, Math.min(6, 64 / n));

  return (
    <span role="status" className={cn("inline-flex", anchor === "mirror" ? "items-center" : "items-end", className)} style={{ height, gap: width * 0.8 }}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: n }, (_, i) => {
        // Bars near the middle reach a little higher, so the row reads as one shape.
        const peak = 0.55 + 0.45 * Math.sin(((i + 0.5) / n) * Math.PI);
        const rest = 0.18;
        const still = rest + (peak - rest) * (0.5 + 0.5 * Math.sin((i / n) * Math.PI * 2));
        return (
          <motion.span
            key={i}
            aria-hidden
            className={cn("block rounded-full bg-primary", anchor === "mirror" ? "origin-center" : "origin-bottom")}
            style={{ width, height, scaleY: reduce ? still : rest, opacity: 0.55 + peak * 0.45 }}
            animate={reduce ? undefined : { scaleY: [rest, peak, rest] }}
            transition={{ duration, repeat: Infinity, ease: "easeInOut", delay: (i / n) * duration * 0.9 }}
          />
        );
      })}
    </span>
  );
}
