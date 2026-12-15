// Text rise: a headline card where each press lifts the current line up and
// out of its own clipping mask while the next line springs up from below,
// letter by letter. Every word has its own mask, so letters appear to rise
// out of a slot in the page. The card is a real <button>; the new line is
// announced through a polite live region. With reduced motion the travel is
// dropped and the lines simply swap.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { ArrowUp } from "lucide-react";

import { cn } from "@/lib/cn";

export type TextRiseProps = {
  phrases?: string[];
  eyebrow?: string;
  /** Delay between letters, in ms. */
  stagger?: number;
  /** How lively each letter lands, 0–100. */
  bounce?: number;
  /** Rise whole words instead of letters. */
  byWord?: boolean;
  onChange?: (index: number) => void;
  className?: string;
};

const DEFAULT_PHRASES = ["Ship faster.", "Design in motion.", "Build with intent.", "Launch on Friday."];

export function TextRise({ phrases = DEFAULT_PHRASES, eyebrow = "Release 4.2", stagger = 30, bounce = 35, byWord = false, onChange, className }: TextRiseProps) {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
  const phrase = phrases[index % phrases.length] ?? "";
  const words = phrase.split(" ");
  const step = stagger / 1000;

  const piece: Variants = {
    hidden: { y: reduce ? 0 : "110%", opacity: reduce ? 0 : 1 },
    shown: (i: number) => ({
      y: "0%",
      opacity: 1,
      transition: { type: "spring", stiffness: 380, damping: 30 - bounce * 0.2, delay: i * step },
    }),
    gone: (i: number) => ({
      y: reduce ? 0 : "-110%",
      opacity: reduce ? 0 : 1,
      transition: { duration: 0.28, ease: [0.5, 0, 0.75, 0], delay: i * step * 0.35 },
    }),
  };

  const advance = () => {
    const next = (index + 1) % phrases.length;
    setIndex(next);
    onChange?.(next);
  };

  let k = 0;
  return (
    <button
      type="button"
      onClick={advance}
      aria-label={`Next headline (${index + 1} of ${phrases.length})`}
      className={cn(
        "group flex w-full flex-col gap-3 rounded-2xl border bg-card p-5 text-start shadow-card outline-none transition-transform duration-150 touch-manipulation active:scale-[0.985] focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="sr-only" aria-live="polite">
        {phrase}
      </span>
      <span aria-hidden className="text-xs font-medium uppercase tracking-wider text-primary">
        {eyebrow}
      </span>
      <span aria-hidden className="block min-h-[2.6rem] text-[2rem] font-bold leading-[1.15] tracking-tight">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={index} className="block" variants={{ hidden: {}, shown: {}, gone: {} }} initial="hidden" animate="shown" exit="gone">
            {words.map((word, w) => (
              <span key={w}>
                {/* Each word is its own mask; the padding keeps descenders inside it. */}
                <span className="-my-[0.12em] inline-block overflow-hidden py-[0.12em] align-bottom whitespace-nowrap">
                  {byWord ? (
                    <motion.span className="inline-block" custom={k++} variants={piece}>
                      {word}
                    </motion.span>
                  ) : (
                    word.split("").map((c, i) => (
                      <motion.span key={i} className="inline-block" custom={k++} variants={piece}>
                        {c}
                      </motion.span>
                    ))
                  )}
                </span>
                {w < words.length - 1 && " "}
              </span>
            ))}
          </motion.span>
        </AnimatePresence>
      </span>
      <span aria-hidden className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="tabular-nums">
          {String(index + 1).padStart(2, "0")} / {String(phrases.length).padStart(2, "0")}
        </span>
        <span className="flex size-8 items-center justify-center rounded-full border bg-background text-foreground transition-transform duration-200 group-hover:-translate-y-0.5">
          <ArrowUp className="size-4" />
        </span>
      </span>
    </button>
  );
}
