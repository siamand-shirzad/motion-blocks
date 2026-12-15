// Falling text: a sentence whose letters come loose when you brush them.
// Hover (or tap) a letter and it drops to the floor of the box
// with a tumble and a small bounce, waits, then springs back into place. The
// sentence keeps its plain text for screen readers (letters are aria-hidden)
// and a "Drop all" button gives keyboard users the same show. Reduced motion
// keeps every letter in place.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDownToLine } from "lucide-react";

import { cn } from "@/lib/cn";

export type FallingTextProps = {
  text?: string;
  /** Seconds a letter takes to hit the floor. */
  fall?: number;
  /** Delay before a fallen letter climbs back, in ms. */
  returnAfter?: number;
  /** Maximum tumble while falling, in degrees. */
  spin?: number;
  /** Show the keyboard-friendly "Drop all" button. */
  showButton?: boolean;
  className?: string;
};

type Drop = { dy: number; rot: number; dx: number; t: number };

export function FallingText({
  text = "Gravity always wins in the end.",
  fall = 0.55,
  returnAfter = 1600,
  spin = 70,
  showButton = true,
  className,
}: FallingTextProps) {
  const box = useRef<HTMLDivElement>(null);
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const [drops, setDrops] = useState<Record<number, Drop>>({});
  const timers = useRef(new Map<number, number>());
  const reduce = useReducedMotion();

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => window.clearTimeout(t));
  }, []);

  const drop = (i: number, stagger = 0) => {
    const el = letters.current[i];
    const container = box.current;
    if (reduce || !el || !container || drops[i]) return;
    const r = el.getBoundingClientRect();
    const c = container.getBoundingClientRect();
    const dy = c.bottom - r.bottom - 6;
    if (dy < 4) return;
    const dir = Math.random() < 0.5 ? -1 : 1;
    setDrops((d) => ({ ...d, [i]: { dy, rot: dir * spin * (0.4 + Math.random() * 0.6), dx: dir * Math.random() * 14, t: stagger } }));
    window.clearTimeout(timers.current.get(i));
    timers.current.set(
      i,
      window.setTimeout(() => {
        timers.current.delete(i);
        setDrops((d) => {
          const next = { ...d };
          delete next[i];
          return next;
        });
      }, returnAfter + fall * 1000 + stagger * 1000),
    );
  };

  const dropAll = () => letters.current.forEach((_, i) => drop(i, Math.random() * 0.35));

  const words = text.split(" ");
  let index = 0;
  return (
    <div className={cn("flex w-full flex-col items-center gap-3", className)}>
      <div ref={box} className="relative flex h-44 w-full items-start justify-center overflow-hidden rounded-2xl border bg-card px-5 pt-6 shadow-card">
        <p className="text-center text-2xl font-semibold leading-snug tracking-tight select-none">
          <span className="sr-only">{text}</span>
          {words.map((word, w) => (
            <span key={w} aria-hidden className="inline-block whitespace-nowrap">
              {word.split("").map((ch) => {
                const i = index++;
                const d = drops[i];
                return (
                  <motion.span
                    key={i}
                    ref={(el) => {
                      letters.current[i] = el;
                    }}
                    className="inline-block"
                    onPointerEnter={() => drop(i)}
                    initial={false}
                    animate={d ? { y: [0, d.dy, d.dy - 14, d.dy], x: d.dx, rotate: d.rot } : { y: 0, x: 0, rotate: 0 }}
                    transition={
                      d
                        ? { duration: fall * 1.35, delay: d.t, times: [0, 0.68, 0.84, 1], ease: ["easeIn", "easeOut", "easeIn"] }
                        : { type: "spring", stiffness: 210, damping: 17 }
                    }
                  >
                    {ch}
                  </motion.span>
                );
              })}
              {w < words.length - 1 && <span className="inline-block w-[0.27em]" />}
            </span>
          ))}
        </p>
        <span aria-hidden className="absolute inset-x-4 bottom-1.5 h-px bg-border" />
      </div>
      {showButton && (
        <button
          type="button"
          onClick={dropAll}
          className="inline-flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-card outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowDownToLine className="size-4" />
          Drop all
        </button>
      )}
    </div>
  );
}
