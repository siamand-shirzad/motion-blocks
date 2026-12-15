// Pixel loader: a small grid of pixels that light up in a pattern (a spiral,
// a diagonal sweep, a snake, a ripple from the centre, or a scatter), each
// pixel flaring and fading so a trail follows the light. The grid follows the
// page's direction, so sweeps start from the inline start in RTL. It is a
// role="status" element with a hidden label; with reduced motion the grid
// shows a still, half-lit pattern.

import { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type PixelPattern = "spiral" | "diagonal" | "snake" | "ripple" | "scatter";

export type PixelLoaderProps = {
  /** Pixels per side, 3–8. */
  grid?: number;
  pattern?: PixelPattern;
  /** Seconds for one pass of the pattern. */
  duration?: number;
  /** Pixel size in px. */
  pixel?: number;
  /** Pixel corner radius, 0 (square) to 50 (round), in %. */
  roundness?: number;
  label?: string;
  className?: string;
};

/** The position (0–1) of each pixel along the pattern, row by row. */
function order(n: number, pattern: PixelPattern): number[] {
  const cells = Array.from({ length: n * n }, (_, i) => ({ r: Math.floor(i / n), c: i % n }));
  const total = n * n;
  if (pattern === "diagonal") return cells.map(({ r, c }) => (r + c) / (2 * (n - 1) + 1));
  if (pattern === "snake") return cells.map(({ r, c }) => (r * n + (r % 2 ? n - 1 - c : c)) / total);
  if (pattern === "ripple") {
    const mid = (n - 1) / 2;
    const max = Math.hypot(mid, mid) + 0.5;
    return cells.map(({ r, c }) => Math.hypot(r - mid, c - mid) / max);
  }
  if (pattern === "scatter") {
    // A fixed shuffle (seeded), so the scatter is the same on every render.
    let seed = 7 + n;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const slots = cells.map((_, i) => i);
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    return cells.map((_, i) => slots.indexOf(i) / total);
  }
  // Spiral inwards, clockwise from the top-start corner.
  const out = new Array<number>(total).fill(0);
  let top = 0, left = 0, bottom = n - 1, right = n - 1, k = 0;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) out[top * n + c] = k++ / total;
    for (let r = top + 1; r <= bottom; r++) out[r * n + right] = k++ / total;
    if (top < bottom) for (let c = right - 1; c >= left; c--) out[bottom * n + c] = k++ / total;
    if (left < right) for (let r = bottom - 1; r > top; r--) out[r * n + left] = k++ / total;
    top++, left++, bottom--, right--;
  }
  return out;
}

export function PixelLoader({ grid = 5, pattern = "spiral", duration = 1.8, pixel = 8, roundness = 25, label = "Loading", className }: PixelLoaderProps) {
  const reduce = useReducedMotion();
  const n = Math.min(8, Math.max(3, Math.round(grid)));
  const positions = useMemo(() => order(n, pattern), [n, pattern]);

  return (
    <span role="status" className={cn("inline-grid", className)} style={{ gridTemplateColumns: `repeat(${n}, ${pixel}px)`, gap: Math.max(2, pixel * 0.35) }}>
      <span className="sr-only">{label}</span>
      {positions.map((p, i) => (
        <motion.span
          key={`${pattern}-${n}-${i}`}
          aria-hidden
          className="block bg-primary"
          style={{ width: pixel, height: pixel, borderRadius: `${roundness}%`, opacity: reduce ? (p < 0.5 ? 0.9 : 0.2) : 0.12, scale: reduce ? 1 : 0.8 }}
          animate={reduce ? undefined : { opacity: [0.12, 1, 0.35, 0.12], scale: [0.8, 1.08, 0.92, 0.8] }}
          transition={{ duration, times: [0, 0.08, 0.35, 1], ease: "easeOut", repeat: Infinity, delay: p * duration }}
        />
      ))}
    </span>
  );
}
