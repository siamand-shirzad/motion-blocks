// Flap board: a split-flap departures board. Press "Next update" (or the board
// itself) and every cell clatters through the alphabet to its new character:
// the top half of the old card folds down over the hinge while the bottom of
// the new one falls into place, one flap at a time, each column starting a
// beat after the one before. The board is decoration for screen readers: the
// full text sits in a polite live region, and the button is a real button.
// The board is always left-to-right; with reduced motion the text swaps at once.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { RefreshCw } from "lucide-react";

import { cn } from "@/lib/cn";

export type FlapBoardProps = {
  /** Boards to cycle through; each is a list of rows. */
  boards?: string[][];
  /** Characters per row. */
  columns?: number;
  /** Time for one flap, in ms. */
  speed?: number;
  /** Delay between columns starting, in ms. */
  stagger?: number;
  title?: string;
  className?: string;
};

const CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-";
const CELL_W = 19;
const CELL_H = 28;

const DEFAULT_BOARDS = [
  ["LISBON   08:45", "TOKYO    09:10", "NEW YORK 09:35"],
  ["BERLIN   10:05", "OSLO     10:20", "DUBAI    10:50"],
  ["NAIROBI  11:15", "SEOUL    11:40", "LIMA     12:00"],
];

const norm = (c: string) => (CHARS.includes(c.toUpperCase()) ? c.toUpperCase() : " ");

function Half({ ch, half }: { ch: string; half: "top" | "bottom" }) {
  return (
    <div className={cn("absolute inset-x-0 h-1/2 overflow-hidden bg-foreground", half === "top" ? "top-0 rounded-t-[3px]" : "bottom-0 rounded-b-[3px]")}>
      <span className="absolute inset-x-0 block text-center font-mono text-base font-semibold text-background" style={{ height: CELL_H, lineHeight: `${CELL_H}px`, top: half === "top" ? 0 : -CELL_H / 2 }}>
        {ch}
      </span>
    </div>
  );
}

function Cell({ target, speed, delay, reduce }: { target: string; speed: number; delay: number; reduce: boolean }) {
  const [cur, setCur] = useState(target);
  const [prev, setPrev] = useState(target);
  const [step, setStep] = useState(0);
  const first = useRef(true);

  // Declared first so a new target re-arms the column delay before the flip effect below reads it.
  useEffect(() => {
    first.current = true;
  }, [target]);
  useEffect(() => {
    if (reduce) {
      setPrev(target);
      setCur(target);
      return;
    }
    if (cur === target) return;
    // The first flip of a change waits for this column's turn; the rest follow at flap speed.
    const wait = first.current ? delay : speed;
    first.current = false;
    const t = window.setTimeout(() => {
      const next = CHARS[(CHARS.indexOf(cur) + 1) % CHARS.length];
      setPrev(cur);
      setCur(next);
      setStep((s) => s + 1);
    }, wait);
    return () => window.clearTimeout(t);
  }, [cur, target, speed, delay, reduce]);

  const half = speed / 2000;
  const flipping = prev !== cur;
  return (
    <div className="relative" style={{ width: CELL_W, height: CELL_H, perspective: 200 }}>
      {/* Static: new top, old bottom (soon covered). */}
      <Half ch={cur} half="top" />
      <Half ch={flipping ? prev : cur} half="bottom" />
      {flipping && (
        <>
          <motion.div key={`a${step}`} className="absolute inset-0" style={{ transformOrigin: "50% 50%" }} initial={{ rotateX: 0 }} animate={{ rotateX: -90 }} transition={{ duration: half, ease: "easeIn" }}>
            <Half ch={prev} half="top" />
          </motion.div>
          <motion.div key={`b${step}`} className="absolute inset-0" style={{ transformOrigin: "50% 50%" }} initial={{ rotateX: 90 }} animate={{ rotateX: 0 }} transition={{ duration: half, delay: half, ease: "easeOut" }}>
            <Half ch={cur} half="bottom" />
          </motion.div>
        </>
      )}
      {/* Hinge line */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-background/40" />
    </div>
  );
}

export function FlapBoard({ boards = DEFAULT_BOARDS, columns = 14, speed = 60, stagger = 30, title = "Departures", className }: FlapBoardProps) {
  const reduce = !!useReducedMotion();
  const [index, setIndex] = useState(0);
  const rows = (boards[index % boards.length] ?? []).map((r) => r.padEnd(columns, " ").slice(0, columns));
  const next = () => setIndex((i) => (i + 1) % boards.length);

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="rounded-xl border bg-card p-3 shadow-raised">
        <div className="mb-2 flex items-center justify-between px-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          <span>{title}</span>
          <span dir="ltr">Gate · Time</span>
        </div>
        <button type="button" onClick={next} aria-hidden tabIndex={-1} dir="ltr" className="flex cursor-pointer flex-col gap-1.5">
          {rows.map((row, r) => (
            <div key={r} className="flex gap-0.5">
              {row.split("").map((c, i) => (
                <Cell key={i} target={norm(c)} speed={speed} delay={i * stagger + r * stagger * 2} reduce={reduce} />
              ))}
            </div>
          ))}
        </button>
      </div>
      <button
        type="button"
        onClick={next}
        className="inline-flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <RefreshCw className="size-4" aria-hidden /> Next update
      </button>
      <p className="sr-only" aria-live="polite">
        {title}: {rows.map((r) => r.trim().replace(/\s+/g, " ")).join("; ")}
      </p>
    </div>
  );
}
