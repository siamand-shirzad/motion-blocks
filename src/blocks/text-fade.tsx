// Text fade: a card of rotating lines. Press it and the current line fades
// out letter by letter while the next fades in, in the order you choose:
// from the start, from the centre, from the end, or scattered. The card is a
// real <button>; the new line is announced through a polite live region and
// the letter spans are hidden from screen readers. "Start" and "end" follow
// the reading direction, so the sweep mirrors in RTL. Fades are opacity
// only, so they stay as they are with reduced motion.

import { useState } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type TextFadeOrder = "start" | "center" | "end" | "random";

export type TextFadeProps = {
  phrases?: string[];
  /** Delay between letters, in ms. */
  stagger?: number;
  /** Fade time of each letter, in ms. */
  duration?: number;
  /** Where the fade starts. */
  order?: TextFadeOrder;
  /** Fade whole words instead of letters. */
  byWord?: boolean;
  onChange?: (index: number) => void;
  className?: string;
};

const DEFAULT_PHRASES = ["Welcome back, Maya.", "Your workspace is ready.", "Three new comments since Friday.", "Let’s pick up where you left off."];

/** Position of piece `i` of `n` in the fade sequence, 0 first. */
function rank(i: number, n: number, order: TextFadeOrder) {
  if (order === "end") return n - 1 - i;
  if (order === "center") return Math.abs(i - (n - 1) / 2);
  if (order === "random") return ((Math.sin(i * 91.7 + 3.1) + 1) / 2) * (n - 1);
  return i;
}

export function TextFade({ phrases = DEFAULT_PHRASES, stagger = 28, duration = 420, order = "start", byWord = false, onChange, className }: TextFadeProps) {
  const [index, setIndex] = useState(0);
  const phrase = phrases[index % phrases.length] ?? "";
  const pieces = byWord ? phrase.split(" ").map((w, i, a) => (i < a.length - 1 ? `${w} ` : w)) : phrase.split("");
  const n = pieces.length;
  const step = (byWord ? stagger * 3 : stagger) / 1000;
  const d = duration / 1000;

  const letter: Variants = {
    hidden: { opacity: 0 },
    shown: (i: number) => ({ opacity: 1, transition: { duration: d, ease: "easeOut", delay: rank(i, n, order) * step } }),
    gone: (i: number) => ({ opacity: 0, transition: { duration: d * 0.6, ease: "easeIn", delay: rank(i, n, order) * step * 0.4 } }),
  };

  const advance = () => {
    const next = (index + 1) % phrases.length;
    setIndex(next);
    onChange?.(next);
  };

  return (
    <button
      type="button"
      onClick={advance}
      aria-label={`Next line (${index + 1} of ${phrases.length})`}
      className={cn(
        "group flex w-full flex-col gap-4 rounded-2xl border bg-card p-5 text-start shadow-card outline-none transition-transform duration-150 touch-manipulation active:scale-[0.985] focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="sr-only" aria-live="polite">
        {phrase}
      </span>
      <span aria-hidden className="block min-h-[4.2rem] text-xl font-semibold leading-snug tracking-tight">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={index} className="block" variants={{ hidden: {}, shown: {}, gone: {} }} initial="hidden" animate="shown" exit="gone">
            {pieces.map((p, i) => (
              <motion.span key={i} custom={i} variants={letter} className={byWord ? "inline" : "inline whitespace-pre-wrap"}>
                {p}
              </motion.span>
            ))}
          </motion.span>
        </AnimatePresence>
      </span>
      <span aria-hidden className="flex items-center gap-1.5">
        {phrases.map((_, i) => (
          <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300", i === index ? "w-5 bg-primary" : "w-1.5 bg-border")} />
        ))}
        <span className="ms-auto flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          Next
          <ChevronRight className="size-3.5 rtl:-scale-x-100" />
        </span>
      </span>
    </button>
  );
}
