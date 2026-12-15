// Text blur: a status line that comes into focus. Press the card and the
// current line dissolves into a blur while the next one resolves from soft
// to sharp, letter by letter, as if a lens were pulling focus. Useful for
// assistant progress steps or rotating taglines. The card is a real
// <button>; the new line is announced through a polite live region. Blur
// and opacity are not movement, so they stay with reduced motion; the small
// lift is dropped.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

export type TextBlurProps = {
  phrases?: string[];
  /** Starting blur of each letter, in px. */
  blur?: number;
  /** Delay between letters, in ms. */
  stagger?: number;
  /** Focus time of each letter, in ms. */
  duration?: number;
  onChange?: (index: number) => void;
  className?: string;
};

const DEFAULT_PHRASES = ["Searching 2,431 documents", "Reading the Q3 board report", "Comparing revenue by region", "Drafting a two-line summary"];

export function TextBlur({ phrases = DEFAULT_PHRASES, blur = 10, stagger = 22, duration = 520, onChange, className }: TextBlurProps) {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
  const phrase = phrases[index % phrases.length] ?? "";
  const step = stagger / 1000;
  const d = duration / 1000;

  const letter: Variants = {
    hidden: { opacity: 0, filter: `blur(${blur}px)`, y: reduce ? 0 : 6, scale: reduce ? 1 : 1.18 },
    shown: (i: number) => ({ opacity: 1, filter: "blur(0px)", y: 0, scale: 1, transition: { duration: d, ease: [0.2, 0.65, 0.3, 1], delay: i * step } }),
    gone: (i: number) => ({
      opacity: 0,
      filter: `blur(${blur * 0.8}px)`,
      y: reduce ? 0 : -4,
      transition: { duration: d * 0.55, ease: "easeIn", delay: i * step * 0.3 },
    }),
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
      aria-label={`Next step (${index + 1} of ${phrases.length})`}
      className={cn(
        "group flex w-full items-center gap-3 rounded-2xl border bg-card px-4 py-4 text-start shadow-card outline-none transition-transform duration-150 touch-manipulation active:scale-[0.985] focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Sparkles className="size-4" />
      </span>
      <span className="sr-only" aria-live="polite">
        {phrase}
      </span>
      <span aria-hidden className="relative block min-w-0 flex-1 text-base font-medium">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={index} className="block" variants={{ hidden: {}, shown: {}, gone: {} }} initial="hidden" animate="shown" exit="gone">
            {phrase.split(" ").map((word, w, all) => {
              const start = all.slice(0, w).join(" ").length + (w > 0 ? 1 : 0);
              return (
                <span key={w}>
                  <span className="inline-block whitespace-nowrap">
                    {word.split("").map((c, i) => (
                      <motion.span key={i} custom={start + i} variants={letter} className="inline-block">
                        {c}
                      </motion.span>
                    ))}
                  </span>
                  {w < all.length - 1 && " "}
                </span>
              );
            })}
            <motion.span custom={phrase.length} variants={letter} className="inline-block text-muted-foreground">
              …
            </motion.span>
          </motion.span>
        </AnimatePresence>
      </span>
      <span aria-hidden className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {index + 1}/{phrases.length}
      </span>
    </button>
  );
}
