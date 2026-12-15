// Thinking loader: the one-line status an AI assistant shows while it works.
// A small spark turns and breathes beside a verb that changes every couple of
// seconds ("Thinking", "Reading files", "Drafting"), each new word rising in
// letter by letter, with an optional elapsed-time counter. It is a
// role="status" region whose accessible text changes only with the word, so
// screen readers are not flooded by the timer. Words in joined scripts
// (Arabic, Persian, Hebrew) rise as a whole so their letters stay connected.

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type ThinkingLoaderProps = {
  words?: string[];
  /** Time each word stays, in ms. */
  interval?: number;
  glyph?: "spark" | "orbit";
  /** Show the seconds since it started. */
  showTimer?: boolean;
  /** Delay between letters of a new word, in ms. */
  stagger?: number;
  className?: string;
};

/** Scripts whose letters join or reorder: split them and the word breaks. */
const JOINED = /[\u0590-\u08FF\uFB1D-\uFEFC]/;

const DEFAULT_WORDS = ["Thinking", "Reading files", "Comparing options", "Drafting a reply", "Double-checking"];

function Spark({ reduce }: { reduce: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      className="size-4 text-primary"
      aria-hidden
      animate={reduce ? undefined : { rotate: [0, 90, 180], scale: [1, 0.72, 1] }}
      transition={{ duration: 1.8, ease: [0.65, 0, 0.35, 1], repeat: Infinity }}
    >
      <path fill="currentColor" d="M12 1.5c.6 4.9 2.6 8.9 10.5 10.5-7.9 1.6-9.9 5.6-10.5 10.5C11.4 17.6 9.4 13.6 1.5 12 9.4 10.4 11.4 6.4 12 1.5Z" />
    </motion.svg>
  );
}

function Orbit({ reduce }: { reduce: boolean }) {
  return (
    <span className="relative flex size-4 items-center justify-center" aria-hidden>
      <span className="size-1.5 rounded-full bg-primary" />
      {[0, 1].map((i) => (
        <motion.span
          key={i}
          className="absolute inset-0"
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: 1.4 + i * 0.5, ease: "linear", repeat: Infinity }}
        >
          <span className={cn("absolute inset-x-0 top-0 mx-auto size-1 rounded-full", i ? "bg-chart-2" : "bg-chart-4")} />
        </motion.span>
      ))}
    </span>
  );
}

export function ThinkingLoader({ words = DEFAULT_WORDS, interval = 2200, glyph = "spark", showTimer = true, stagger = 28, className }: ThinkingLoaderProps) {
  const reduce = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (words.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % words.length), interval);
    return () => window.clearInterval(id);
  }, [interval, words.length]);

  useEffect(() => {
    if (!showTimer) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [showTimer]);

  const word = words[index % words.length] ?? "";

  return (
    <div role="status" className={cn("inline-flex h-8 items-center gap-2 text-sm", className)}>
      {glyph === "spark" ? <Spark reduce={reduce} /> : <Orbit reduce={reduce} />}
      <span className="relative inline-flex overflow-hidden font-medium">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={word} className="inline-flex whitespace-pre" exit={{ opacity: 0, y: -10, filter: "blur(4px)", transition: { duration: 0.2 } }}>
            {/* Letters animate one by one; the whole word stays readable to assistive tech. */}
            <span className="sr-only">{word}</span>
            <span aria-hidden className="inline-flex whitespace-pre">
              {(JOINED.test(word) ? [word] : Array.from(word)).map((ch, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ type: "spring", stiffness: 420, damping: 28, delay: (i * stagger) / 1000 }}
                >
                  {ch}
                </motion.span>
              ))}
            </span>
          </motion.span>
        </AnimatePresence>
        <motion.span aria-hidden className="text-muted-foreground" animate={reduce ? undefined : { opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.4, repeat: Infinity }}>
          …
        </motion.span>
      </span>
      {showTimer && (
        <span aria-hidden dir="ltr" className="text-xs tabular-nums text-muted-foreground">
          {seconds}s
        </span>
      )}
    </div>
  );
}
