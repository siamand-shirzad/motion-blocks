// Shimmer text: a line of text with a band of light sliding across it, the
// standard "still working" label for AI and background tasks. The text stays
// real, selectable text (the shine is a clipped background), so screen readers
// read it normally. The band travels in the reading direction: left to right,
// and right to left in RTL. With reduced motion, or when `active` is off, it
// is plain text.

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type ShimmerTextProps = {
  children?: ReactNode;
  /** Seconds for the band to cross. */
  duration?: number;
  /** Width of the bright band, 5–50% of the text. */
  spread?: number;
  /** Pause between sweeps, in seconds. */
  pause?: number;
  active?: boolean;
  className?: string;
};

export function ShimmerText({ children = "Generating your report…", duration = 1.8, spread = 18, pause = 0.3, active = true, className }: ShimmerTextProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (ref.current) setRtl(getComputedStyle(ref.current).direction === "rtl");
  }, []);

  if (!active || reduce) return <span ref={ref} className={cn("text-muted-foreground", className)}>{children}</span>;

  // The background is 4× the text, so a band of `spread`% of the text is a quarter of that on the background.
  const half = Math.min(50, Math.max(5, spread)) / 8;
  const base = "var(--muted-foreground)";
  const shine = "var(--foreground)";
  // The band sits in the middle of a background 4× the text's width; sliding the background moves it across.
  const image = `linear-gradient(90deg, ${base} ${50 - half}%, ${shine} 50%, ${base} ${50 + half}%)`;
  const from = rtl ? "0% 0" : "100% 0";
  const to = rtl ? "100% 0" : "0% 0";

  return (
    <motion.span
      ref={ref}
      className={cn("inline-block bg-clip-text text-transparent", className)}
      style={{ backgroundImage: image, backgroundSize: "400% 100%", backgroundRepeat: "no-repeat", WebkitBackgroundClip: "text" }}
      initial={{ backgroundPosition: from }}
      animate={{ backgroundPosition: [from, to] }}
      transition={{ duration, ease: "easeInOut", repeat: Infinity, repeatDelay: pause }}
    >
      {children}
    </motion.span>
  );
}
