// Stepper dots: pagination dots where the active dot is a pill. Moving to
// another page stretches the pill like a drop of liquid: its leading edge
// races ahead on a stiff spring while the trailing edge follows on a softer
// one, then the two meet again at the new dot. The other dots slide aside to
// make room. Optional autoplay fills the pill as a progress bar and pauses
// while the pointer or focus is inside.
// The dots are a tablist with roving focus (arrow keys, Home, End); each dot
// is a real button with "Page n of m". The pill mirrors in RTL.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type StepperDotsProps = {
  count?: number;
  /** Active page (controlled). */
  active?: number;
  defaultActive?: number;
  onChange?: (index: number) => void;
  /** Width of the active pill in px. */
  pillWidth?: number;
  /** Diameter of an inactive dot in px. */
  dotSize?: number;
  /** How far the trailing edge lags behind, 0 (rigid) to 100 (very liquid). */
  stretch?: number;
  /** Seconds per page when autoplaying; 0 turns autoplay off. */
  autoplay?: number;
  label?: string;
  className?: string;
};

const GAP = 8;

export function StepperDots({
  count = 5,
  active: controlled,
  defaultActive = 0,
  onChange,
  pillWidth = 28,
  dotSize = 8,
  stretch = 55,
  autoplay = 0,
  label = "Pages",
  className,
}: StepperDotsProps) {
  const [inner, setInner] = useState(defaultActive);
  const active = Math.min(count - 1, Math.max(0, controlled ?? inner));
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const pitch = dotSize + GAP;
  const total = (count - 1) * pitch + pillWidth;
  // Slot start for a dot, in reading order; mirrored to physical px for RTL.
  const slotStart = (j: number) => (j <= active ? j * pitch : (j - 1) * pitch + pillWidth + GAP);
  const physical = (start: number, width: number) => (rtl ? total - start - width : start);

  const go = (next: number) => {
    const n = ((next % count) + count) % count;
    setInner(n);
    onChange?.(n);
  };

  // The liquid pill: two edges, each on its own spring.
  const left = useMotionValue(physical(active * pitch, pillWidth));
  const right = useMotionValue(physical(active * pitch, pillWidth) + pillWidth);
  const width = useTransform(() => Math.max(dotSize, right.get() - left.get()));
  const first = useRef(true);
  useEffect(() => {
    const l = physical(active * pitch, pillWidth);
    const r = l + pillWidth;
    if (first.current || reduced) {
      first.current = false;
      left.set(l);
      right.set(r);
      return;
    }
    const forward = l > left.get();
    const lead = { type: "spring" as const, stiffness: 520, damping: 34 };
    const lag = { type: "spring" as const, stiffness: 520 - stretch * 4.2, damping: 34 - stretch * 0.1 };
    const a = animate(left, l, forward ? lag : lead);
    const b = animate(right, r, forward ? lead : lag);
    return () => {
      a.stop();
      b.stop();
    };
    // physical() only changes with the values listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, pitch, pillWidth, rtl, stretch, reduced, total]);

  // Autoplay, paused while hovered or focused.
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!autoplay || paused) return;
    const t = window.setTimeout(() => go(active + 1), autoplay * 1000);
    return () => window.clearTimeout(t);
    // go() is recreated each render; the timer only depends on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, paused, active, count]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    let next: number | null = null;
    if (e.key === fwd) next = (active + 1) % count;
    else if (e.key === back) next = (active - 1 + count) % count;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = count - 1;
    if (next === null) return;
    e.preventDefault();
    go(next);
    buttons.current[next]?.focus();
  };

  const dotSpring = { type: "spring" as const, stiffness: 420, damping: 32 };
  return (
    <div
      ref={root}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn("relative h-10", className)}
      style={{ width: total }}
    >
      {Array.from({ length: count }, (_, j) => {
        const isActive = j === active;
        const w = isActive ? pillWidth : dotSize;
        return (
          <motion.span
            key={j}
            aria-hidden
            className="absolute top-1/2 rounded-full bg-muted-foreground/25"
            style={{ height: dotSize, marginTop: -dotSize / 2 }}
            initial={false}
            animate={{ left: physical(slotStart(j), w), width: w }}
            transition={reduced ? { duration: 0 } : dotSpring}
          />
        );
      })}
      <motion.span
        aria-hidden
        className="absolute top-1/2 overflow-hidden rounded-full bg-primary"
        style={{ left, width, height: dotSize, marginTop: -dotSize / 2 }}
      >
        {autoplay > 0 && (
          <motion.span
            key={`${active}-${paused}`}
            className="absolute inset-0 origin-left bg-primary-foreground/35 rtl:origin-right"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: paused ? 0 : 1 }}
            transition={{ duration: paused ? 0.2 : autoplay, ease: "linear" }}
          />
        )}
      </motion.span>
      {Array.from({ length: count }, (_, j) => {
        const w = j === active ? pillWidth : dotSize;
        const x = physical(slotStart(j), w) - GAP / 2;
        return (
          <button
            key={j}
            ref={(el) => {
              buttons.current[j] = el;
            }}
            type="button"
            role="tab"
            aria-selected={j === active}
            aria-label={`Page ${j + 1} of ${count}`}
            tabIndex={j === active ? 0 : -1}
            onClick={() => go(j)}
            className="absolute inset-y-0 rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            style={{ left: x, width: w + GAP }}
          />
        );
      })}
    </div>
  );
}
