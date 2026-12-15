// Dot loader: a row of dots that ripple while something loads. Three styles:
// "wave" (dots rise in turn, like a typing indicator), "pulse" (dots swell
// and fade in turn) and "chase" (one bright dot runs along the row). The ripple
// travels from the inline start, so it runs right-to-left in RTL. It is a
// role="status" element with a visually hidden label, and it holds still when
// reduced motion is preferred.

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type DotLoaderProps = {
  variant?: "wave" | "pulse" | "chase";
  /** Number of dots, 2–7. */
  count?: number;
  /** Dot diameter in px. */
  size?: number;
  /** Seconds for one full ripple. */
  duration?: number;
  /** Dot colour: the brand colour, or quiet grey for typing bubbles. */
  tone?: "primary" | "muted";
  label?: string;
  className?: string;
};

export function DotLoader({ variant = "wave", count = 3, size = 8, duration = 1.2, tone = "primary", label = "Loading", className }: DotLoaderProps) {
  const reduce = useReducedMotion();
  const n = Math.min(7, Math.max(2, Math.round(count)));
  const step = duration / (n + 1.5);

  const motionFor = (i: number) => {
    const timing = { duration, repeat: Infinity, ease: "easeInOut" as const, delay: i * step, times: [0, 0.3, 0.6, 1] };
    if (variant === "wave") return { animate: { y: [0, -size * 0.9, 0, 0], opacity: [0.45, 1, 0.45, 0.45] }, transition: timing };
    if (variant === "pulse") return { animate: { scale: [0.6, 1.15, 0.6, 0.6], opacity: [0.35, 1, 0.35, 0.35] }, transition: timing };
    return {
      animate: { opacity: [0.2, 1, 0.2, 0.2], scale: [0.85, 1.1, 0.85, 0.85] },
      transition: { ...timing, ease: "linear" as const, times: [0, 0.08, 0.45, 1] },
    };
  };

  return (
    <span role="status" className={cn("inline-flex items-center", className)} style={{ gap: size * 0.75, height: size * 2.4 }}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: n }, (_, i) => {
        const m = motionFor(i);
        return (
          <motion.span
            key={i}
            aria-hidden
            className={cn("block rounded-full", tone === "muted" ? "bg-muted-foreground" : "bg-primary")}
            // Rest values in style, so dots still waiting on their delay don't flash at full strength.
            style={
              reduce
                ? { width: size, height: size, opacity: 0.35 + (0.65 * (i + 1)) / n }
                : { width: size, height: size, opacity: variant === "chase" ? 0.2 : variant === "pulse" ? 0.35 : 0.45, scale: variant === "wave" ? 1 : variant === "pulse" ? 0.6 : 0.85 }
            }
            animate={reduce ? undefined : m.animate}
            transition={m.transition}
          />
        );
      })}
    </span>
  );
}
