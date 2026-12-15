// Trace loader: a comet of light that runs around an outline (a rounded
// square, a circle or an infinity loop), its tail fading behind the head. The
// tail is three stacked strokes of the same path that share a head, so it
// reads as one soft streak. It runs clockwise, and counter-clockwise in RTL.
// It is a role="status" element with a hidden label; with reduced motion the
// comet holds still on the outline.

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type TraceShape = "square" | "circle" | "infinity";

export type TraceLoaderProps = {
  shape?: TraceShape;
  /** Size in px. */
  size?: number;
  /** Seconds per lap. */
  duration?: number;
  /** Tail length as a share of the outline, 10–70%. */
  tail?: number;
  /** Line width (in a 48-unit box). */
  stroke?: number;
  label?: string;
  className?: string;
};

const PATHS: Record<TraceShape, string> = {
  square: "M14 4H34A10 10 0 0 1 44 14V34A10 10 0 0 1 34 44H14A10 10 0 0 1 4 34V14A10 10 0 0 1 14 4Z",
  circle: "M24 4A20 20 0 1 1 24 44A20 20 0 1 1 24 4Z",
  infinity:
    "M24 24C28 18 33 14 38 14C43 14 46 18.5 46 24C46 29.5 43 34 38 34C33 34 28 30 24 24C20 18 15 14 10 14C5 14 2 18.5 2 24C2 29.5 5 34 10 34C15 34 20 30 24 24Z",
};

export function TraceLoader({ shape = "square", size = 48, duration = 1.6, tail = 35, stroke = 3, label = "Loading", className }: TraceLoaderProps) {
  const reduce = useReducedMotion();
  const d = PATHS[shape];
  const len = Math.min(70, Math.max(10, tail)) / 100;
  const layers = [
    { share: 1, opacity: 0.22, width: stroke * 0.7 },
    { share: 0.6, opacity: 0.55, width: stroke * 0.9 },
    { share: 0.25, opacity: 1, width: stroke },
  ];

  return (
    <span role="status" className={cn("inline-flex", className)}>
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 48 48" width={size} height={size} className="overflow-visible rtl:-scale-x-100" aria-hidden>
        <path d={d} fill="none" stroke="var(--muted)" strokeWidth={stroke} strokeLinejoin="round" />
        {layers.map(({ share, opacity, width }) => {
          const l = len * share;
          // Shorter layers start further along, so every layer's head meets at the same point.
          const lead = len - l;
          return (
            <motion.path
              key={share}
              d={d}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={opacity}
              style={{ pathLength: l, pathSpacing: 1 - l, pathOffset: lead + 0.15 }}
              animate={reduce ? undefined : { pathOffset: [lead, lead + 1] }}
              transition={{ duration, ease: "linear", repeat: Infinity }}
            />
          );
        })}
      </svg>
    </span>
  );
}
