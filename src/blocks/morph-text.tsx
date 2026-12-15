// Morph text: a word that turns into the next one letter by letter. Letters
// the two words share glide to their new places (each letter has its own
// layout id, keyed by character and occurrence), letters that are gone sink
// away and new ones rise in with a small stagger. Press the word, or let it
// cycle on a timer that pauses while hovered or focused.
// The word is a button; the animated letters are hidden from screen readers,
// which hear the current word once through a polite live region. The letter
// row takes its direction from the word (dir="auto"), so mixed-direction
// pages keep each word's reading order. Scripts whose letters join (Arabic,
// Persian) lose the joins while split, so use this for Latin-script words.

import { useEffect, useId, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";

import { cn } from "@/lib/cn";

export type MorphTextProps = {
  words?: string[];
  /** Seconds between words when cycling; 0 changes only on press. */
  interval?: number;
  /** How lively the letters land, 0 (none) to 100. */
  bounce?: number;
  /** Delay between incoming letters, in ms. */
  stagger?: number;
  onWordChange?: (word: string, index: number) => void;
  className?: string;
};

/** Split a word into letters keyed by character and occurrence: "deploy" → d-0, e-0, p-0, … */
function letters(word: string) {
  const seen: Record<string, number> = {};
  return Array.from(word).map((ch) => {
    const n = seen[ch] ?? 0;
    seen[ch] = n + 1;
    return { ch, key: `${ch}-${n}` };
  });
}

export function MorphText({ words = ["design", "deploy", "debug", "delight", "deliver"], interval = 2.4, bounce = 25, stagger = 28, onWordChange, className }: MorphTextProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const group = useId();
  const word = words[index % words.length] ?? "";
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 30 - bounce * 0.18 };

  const next = () => {
    const i = (index + 1) % words.length;
    setIndex(i);
    onWordChange?.(words[i], i);
  };
  useEffect(() => {
    if (!interval || paused || words.length < 2) return;
    const t = window.setTimeout(next, interval * 1000);
    return () => window.clearTimeout(t);
    // next() only depends on index, which is listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interval, paused, index, words.length]);

  const list = letters(word);
  return (
    <LayoutGroup id={group}>
      <button
        type="button"
        onClick={next}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        aria-label="Show the next word"
        className={cn("inline-flex min-h-10 items-center rounded-xl px-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
      >
        <span dir="auto" aria-hidden className="relative inline-flex">
          <AnimatePresence mode="popLayout" initial={false}>
            {list.map((l, i) => (
              <motion.span
                key={l.key}
                layoutId={l.key}
                className="inline-block whitespace-pre"
                initial={{ opacity: 0, y: "0.45em", filter: "blur(6px)", scale: 0.9 }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1, transition: { ...spring, delay: reduced ? 0 : (i * stagger) / 1000 } }}
                exit={{ opacity: 0, y: "-0.45em", filter: "blur(6px)", scale: 0.9, transition: { duration: reduced ? 0 : 0.18 } }}
                transition={spring}
              >
                {l.ch}
              </motion.span>
            ))}
          </AnimatePresence>
        </span>
      </button>
      <span className="sr-only" aria-live="polite">
        {word}
      </span>
    </LayoutGroup>
  );
}
