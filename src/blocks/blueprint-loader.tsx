// Blueprint loader: a technical drawing that draws itself on graph paper. The
// outline of a house (or a box) is inked stroke by stroke, the dimension lines
// follow with their measurements, the sheet holds for a moment, then fades and
// starts a new drawing. Lines are SVG paths animated by length. A drawing is
// not mirrored, so the SVG stays left-to-right in RTL. It is a role="status"
// element with a hidden label; with reduced motion the finished drawing shows.

import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type BlueprintSubject = "house" | "box";

export type BlueprintLoaderProps = {
  subject?: BlueprintSubject;
  /** Seconds per drawing, including the hold and fade. */
  duration?: number;
  /** Show the graph-paper grid. */
  grid?: boolean;
  /** Line width (in a 120-unit-wide sheet). */
  stroke?: number;
  /** Width in px. */
  width?: number;
  label?: string;
  className?: string;
};

type Sheet = { lines: string[]; dims: string[]; labels: { x: number; y: number; text: string; rotate?: number }[] };

const SHEETS: Record<BlueprintSubject, Sheet> = {
  house: {
    lines: [
      "M30 70H90V42H30Z",
      "M26 44L60 20L94 44",
      "M76 33V24H83V38",
      "M54 70V56H66V70",
      "M36 50H48V60H36ZM42 50V60M36 55H48",
      "M72 50H84V60H72ZM78 50V60M72 55H84",
    ],
    dims: ["M30 80H90M30 77V83M90 77V83", "M104 20V70M101 20H107M101 70H107"],
    labels: [
      { x: 60, y: 77.5, text: "6.00 m" },
      { x: 110, y: 45, text: "5.20 m", rotate: 90 },
    ],
  },
  box: {
    lines: ["M60 18L86 31L60 44L34 31Z", "M34 31V59L60 72", "M86 31V59L60 72", "M60 44V72"],
    dims: ["M28 64L54 77M27 61L29 67M53 74L55 80", "M92 34V62M89 34H95M89 62H95"],
    labels: [
      { x: 36, y: 76, text: "400", rotate: 27 },
      { x: 99, y: 48, text: "300", rotate: 90 },
    ],
  },
};

export function BlueprintLoader({ subject = "house", duration = 4.5, grid = true, stroke = 1.2, width = 180, label = "Loading", className }: BlueprintLoaderProps) {
  const reduce = useReducedMotion();
  const pattern = `grid${useId().replace(/[^\w-]/g, "")}`;
  const sheet = SHEETS[subject];
  const all = [...sheet.lines, ...sheet.dims];
  const fadeAt = 0.86;
  const slot = 0.62 / all.length;

  // Keyframes for one stroke: wait, draw, hold, fade with the sheet.
  const draw = (i: number) => {
    const s = 0.04 + i * slot;
    const e = Math.min(fadeAt - 0.04, s + slot * 1.8);
    return {
      animate: { pathLength: [0, 0, 1, 1, 1], opacity: [0, 0, 1, 1, 0] },
      transition: { duration, times: [0, s, e, fadeAt, 1], ease: "easeInOut" as const, repeat: Infinity },
    };
  };
  const labelsAt = 0.04 + all.length * slot;

  return (
    <span role="status" className={cn("inline-block overflow-hidden rounded-xl border bg-primary/5", className)} style={{ width }}>
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 120 90" className="block w-full" aria-hidden>
        <defs>
          <pattern id={pattern} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M6 0H0V6" fill="none" stroke="var(--primary)" strokeOpacity="0.12" strokeWidth="0.4" />
          </pattern>
        </defs>
        {grid && <rect width="120" height="90" fill={`url(#${pattern})`} />}
        {all.map((d, i) => {
          const isDim = i >= sheet.lines.length;
          const m = draw(i);
          return (
            <motion.path
              key={`${subject}-${i}`}
              d={d}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={isDim ? stroke * 0.6 : stroke}
              strokeOpacity={isDim ? 0.7 : 1}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={reduce ? { pathLength: 1, opacity: 1 } : m.animate}
              transition={reduce ? { duration: 0 } : m.transition}
            />
          );
        })}
        {sheet.labels.map((l) => (
          <motion.text
            key={`${subject}-${l.text}`}
            x={l.x}
            y={l.y}
            textAnchor="middle"
            fontSize="4.6"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="var(--primary)"
            transform={l.rotate ? `rotate(${l.rotate} ${l.x} ${l.y})` : undefined}
            initial={reduce ? false : { opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
            transition={reduce ? { duration: 0 } : { duration, times: [0, labelsAt, labelsAt + 0.06, fadeAt, 1], repeat: Infinity }}
          >
            {l.text}
          </motion.text>
        ))}
      </svg>
    </span>
  );
}
