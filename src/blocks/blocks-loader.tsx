// Blocks loader: a sliding-tile puzzle that never ends. Blocks sit on a small
// grid with one gap, and every beat the block behind the gap slides into it on
// a spring, so the gap walks round the ring and the blocks march clockwise.
// "2" is a 2×2 grid with three blocks; "3" is a 3×3 ring of seven blocks
// around a still centre. Positions mirror in RTL, so the march runs
// counter-clockwise there. It is a role="status" element with a hidden label;
// with reduced motion the blocks stay put.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type BlocksLoaderProps = {
  grid?: 2 | 3;
  /** Block size in px. */
  size?: number;
  /** Time between moves, in ms. */
  interval?: number;
  /** How lively each slide lands, 0–100. */
  bounce?: number;
  label?: string;
  className?: string;
};

// The ring of cells, clockwise from the top-start corner, as [column, row].
const RINGS: Record<2 | 3, [number, number][]> = {
  2: [[0, 0], [1, 0], [1, 1], [0, 1]],
  3: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]],
};
const COLORS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

export function BlocksLoader({ grid = 2, size = 18, interval = 420, bounce = 35, label = "Loading", className }: BlocksLoaderProps) {
  const reduce = useReducedMotion();
  const ring = RINGS[grid];
  // slots[i] = id of the block in ring cell i, or -1 for the gap. Kept with its grid so a grid change starts fresh.
  const fresh = (g: 2 | 3) => RINGS[g].map((_, i, all) => (i === all.length - 1 ? -1 : i));
  const [state, setState] = useState(() => ({ grid, slots: fresh(grid) }));
  const slots = state.grid === grid ? state.slots : fresh(grid);
  const [rtl, setRtl] = useState(false);
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (box.current) setRtl(getComputedStyle(box.current).direction === "rtl");
  }, []);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => {
      setState((prev) => {
        const s = prev.grid === grid ? prev.slots : fresh(grid);
        const gap = s.indexOf(-1);
        const from = (gap - 1 + s.length) % s.length;
        const next = [...s];
        next[gap] = s[from];
        next[from] = -1;
        return { grid, slots: next };
      });
    }, interval);
    return () => window.clearInterval(id);
  }, [interval, reduce, grid]);

  const gap = Math.round(size * 0.22);
  const pitch = size + gap;
  const side = grid * size + (grid - 1) * gap;

  return (
    <span ref={box} role="status" className={cn("relative inline-block", className)} style={{ width: side, height: side }}>
      <span className="sr-only">{label}</span>
      {grid === 3 && (
        <span aria-hidden className="absolute rounded-[28%] bg-muted" style={{ width: size, height: size, top: pitch, insetInlineStart: pitch }} />
      )}
      {slots.map((id, cell) => {
        if (id < 0) return null;
        const [col, row] = ring[cell];
        return (
          <motion.span
            key={id}
            aria-hidden
            className={cn("absolute start-0 top-0 rounded-[28%] shadow-card", COLORS[id % COLORS.length])}
            style={{ width: size, height: size }}
            initial={false}
            animate={{ x: (rtl ? -1 : 1) * col * pitch, y: row * pitch }}
            transition={{ type: "spring", stiffness: 520, damping: 34 - bounce * 0.22 }}
          />
        );
      })}
    </span>
  );
}
