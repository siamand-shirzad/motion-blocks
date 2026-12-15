// Load cards: a reading list with a "Load more" button. Pressing it turns the
// button into a spinner, drops shimmering placeholder cards into the list, then
// swaps them for the real cards, which rise in one after another. The list
// scrolls the new cards into view. While loading, the list is aria-busy and the
// button is disabled; the result ("3 more articles") is announced politely.
// When everything is shown the button offers to start over.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, BookOpen, LoaderCircle, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type LoadCard = { id: string; title: string; source: string; minutes: number; tone?: 1 | 2 | 3 | 4 | 5 };

export type LoadCardsProps = {
  cards?: LoadCard[];
  /** How many cards show at first. */
  initial?: number;
  /** How many cards each press adds. */
  batch?: number;
  /** Pretend network time, in ms. */
  delay?: number;
  /** Delay between cards as they appear, in ms. */
  stagger?: number;
  className?: string;
};

const DEFAULT_CARDS: LoadCard[] = [
  { id: "1", title: "Designing for the first ten seconds", source: "UX Collective", minutes: 6, tone: 1 },
  { id: "2", title: "Springs, not durations: a motion primer", source: "Frontend Weekly", minutes: 9, tone: 4 },
  { id: "3", title: "How we cut our bundle by 40%", source: "Engineering Blog", minutes: 7, tone: 2 },
  { id: "4", title: "The quiet power of empty states", source: "Smashing", minutes: 5, tone: 3 },
  { id: "5", title: "Writing error messages people read", source: "Content Design", minutes: 4, tone: 5 },
  { id: "6", title: "A field guide to focus rings", source: "A11y Notes", minutes: 8, tone: 1 },
  { id: "7", title: "Shipping dark mode without regrets", source: "CSS Tricks", minutes: 6, tone: 2 },
  { id: "8", title: "Why your skeletons feel slow", source: "Perf Matters", minutes: 5, tone: 4 },
];

export function LoadCards({ cards = DEFAULT_CARDS, initial = 2, batch = 2, delay = 900, stagger = 70, className }: LoadCardsProps) {
  const [shown, setShown] = useState(initial);
  const [loading, setLoading] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [round, setRound] = useState(0);
  const [freshFrom, setFreshFrom] = useState(Infinity);
  const timer = useRef<number | undefined>(undefined);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const done = shown >= cards.length;
  const load = () => {
    if (loading || done) return;
    const count = Math.min(batch, cards.length - shown);
    setLoading(count);
    timer.current = window.setTimeout(() => {
      setLoading(0);
      setFreshFrom(shown);
      setShown(shown + count);
      setAnnounce(`${count} more article${count === 1 ? "" : "s"} loaded`);
    }, delay);
  };
  const reset = () => {
    setShown(initial);
    setFreshFrom(Infinity);
    setRound((r) => r + 1);
    setAnnounce("Back to the top");
    list.current?.scrollTo({ top: 0 });
  };

  // Keep the newest cards (or their placeholders) in view.
  useEffect(() => {
    const el = list.current;
    if (!el || (shown === initial && !loading)) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [shown, loading, initial]);

  return (
    <div className={cn("flex w-72 flex-col gap-3", className)}>
      <div ref={list} aria-busy={loading > 0} className="-mx-2 flex max-h-44 flex-col gap-2 overflow-y-auto overscroll-contain px-2 py-1">
        <ul className="flex flex-col gap-2" aria-label="Reading list">
          {cards.slice(0, shown).map((card, i) => {
            const fresh = i >= freshFrom;
            const tone = `var(--chart-${card.tone ?? 1})`;
            return (
              <motion.li
                key={`${round}-${card.id}`}
                initial={fresh ? { opacity: 0, y: 14, scale: 0.97 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 28, delay: fresh ? ((i - freshFrom) * stagger) / 1000 : 0 }}
                className="flex items-center gap-3 rounded-xl border bg-card p-2.5 shadow-card"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklch, ${tone} 18%, transparent)`, color: tone }}>
                  <BookOpen className="size-4" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{card.title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {card.source} · {card.minutes} min read
                  </span>
                </span>
              </motion.li>
            );
          })}
        </ul>
        <AnimatePresence>
          {Array.from({ length: loading }, (_, i) => (
            <motion.div
              key={`skeleton-${i}`}
              aria-hidden
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 62 }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.2, delay: i * 0.05 }}
              className="flex shrink-0 items-center gap-3 overflow-hidden rounded-xl border border-dashed bg-card/60 p-2.5"
            >
              <span className="size-10 shrink-0 rounded-lg bg-muted motion-safe:animate-pulse" />
              <span className="flex flex-1 flex-col gap-1.5">
                <span className="h-3 w-4/5 rounded bg-muted motion-safe:animate-pulse" />
                <span className="h-2.5 w-2/5 rounded bg-muted motion-safe:animate-pulse" />
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <motion.button
        type="button"
        onClick={done ? reset : load}
        disabled={loading > 0}
        whileTap={{ scale: 0.97 }}
        className="flex h-10 items-center justify-center gap-2 rounded-xl border bg-card text-sm font-medium shadow-card transition-colors hover:bg-muted disabled:cursor-progress focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={loading ? "loading" : done ? "done" : "more"}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="flex items-center gap-2"
          >
            {loading ? (
              <>
                <LoaderCircle className="size-4 motion-safe:animate-spin" /> Loading…
              </>
            ) : done ? (
              <>
                <RotateCcw className="size-4" /> Start over
              </>
            ) : (
              <>
                <ArrowDown className="size-4" /> Load more <span className="text-muted-foreground">({cards.length - shown})</span>
              </>
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
