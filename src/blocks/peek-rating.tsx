// Peek rating: a five-star rating with a little face hiding behind the bar.
// Hover or focus the stars and the face peeks up over the edge, slides to sit
// above the star you are on, and its expression follows the score: a frown
// at one star, a grin at five, its eyes glancing down at the star. Choosing a
// score makes it hop. The stars are a proper radiogroup: arrow keys move and
// select (mirrored in RTL), Home and End jump, and each star is labelled with
// its word ("Poor", "Loved it"). With reduced motion the face still changes
// expression but stops travelling.

import { useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useAnimate } from "motion/react";
import { Star } from "lucide-react";

import { cn } from "@/lib/cn";

export type PeekRatingProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  /** Words for 1…5 stars. */
  labels?: string[];
  /** Star size in px. */
  size?: number;
  /** How far the face peeks out, in px. */
  peek?: number;
  /** How lively the face moves, 0–100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const DEFAULT_LABELS = ["Terrible", "Poor", "Okay", "Good", "Loved it"];

/** Mouth as a quadratic curve: -1 frown … 1 grin. */
function mouth(mood: number) {
  const y = 27;
  return `M 13 ${y - mood * 1.5} Q 20 ${y + mood * 6} 27 ${y - mood * 1.5}`;
}

export function PeekRating({
  value: controlled,
  defaultValue = 0,
  onChange,
  labels = DEFAULT_LABELS,
  size = 34,
  peek = 26,
  bounce = 45,
  label = "Rate your order",
  className,
}: PeekRatingProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [hover, setHover] = useState<number | null>(null);
  const [focusWithin, setFocusWithin] = useState(false);
  const stars = useRef<(HTMLButtonElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const [faceX, setFaceX] = useState(0);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const count = labels.length;

  const shown = hover ?? (value || null);
  const awake = hover !== null || focusWithin;
  const mood = shown ? ((shown - 1) / Math.max(1, count - 1)) * 2 - 1 : 0;

  // Sit the face over the star being considered (or the middle when none).
  useLayoutEffect(() => {
    const box = bar.current;
    if (!box) return;
    const b = box.getBoundingClientRect();
    const target = shown ? stars.current[shown - 1] : null;
    const r = target?.getBoundingClientRect();
    setFaceX(r ? r.left + r.width / 2 - b.left : b.width / 2);
  }, [shown, size, count]);

  const choose = (n: number) => {
    setInner(n);
    onChange?.(n);
    if (scope.current) animate(scope.current, { y: [0, -10, 0] }, { duration: 0.35, ease: "easeOut" });
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const current = value || 0;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = current + (rtl ? -1 : 1);
    else if (e.key === "ArrowLeft") next = current + (rtl ? 1 : -1);
    else if (e.key === "ArrowUp") next = current + 1;
    else if (e.key === "ArrowDown") next = current - 1;
    else if (e.key === "Home") next = 1;
    else if (e.key === "End") next = count;
    if (next === null) return;
    e.preventDefault();
    next = Math.max(1, Math.min(count, next));
    choose(next);
    stars.current[next - 1]?.focus();
  };

  const spring = { type: "spring" as const, stiffness: 320, damping: 26 - bounce * 0.16 };

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div ref={bar} className="relative pt-10">
        {/* The face lives behind the bar and peeks over its top edge. */}
        <motion.div
          aria-hidden
          className="absolute top-10 left-0"
          initial={false}
          animate={{ x: faceX - 20, y: awake ? -peek : 6 }}
          transition={spring}
        >
          <div ref={scope}>
            <svg width="40" height="40" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="19" fill="var(--warning)" />
              <motion.g initial={false} animate={{ y: hover !== null ? 1.5 : -1 }} transition={spring}>
                <circle cx="14" cy="17" r="2.4" fill="var(--foreground)" />
                <circle cx="26" cy="17" r="2.4" fill="var(--foreground)" />
              </motion.g>
              {/* Brows tilt sad at low scores. */}
              <motion.path
                d="M 10.5 12 L 16.5 12"
                stroke="var(--foreground)"
                strokeWidth="1.6"
                strokeLinecap="round"
                initial={false}
                animate={{ rotate: mood < -0.2 ? -14 : 0, y: mood > 0.6 ? -1.5 : 0 }}
                style={{ transformOrigin: "13.5px 12px" }}
                transition={spring}
              />
              <motion.path
                d="M 23.5 12 L 29.5 12"
                stroke="var(--foreground)"
                strokeWidth="1.6"
                strokeLinecap="round"
                initial={false}
                animate={{ rotate: mood < -0.2 ? 14 : 0, y: mood > 0.6 ? -1.5 : 0 }}
                style={{ transformOrigin: "26.5px 12px" }}
                transition={spring}
              />
              <motion.path initial={false} animate={{ d: mouth(mood) }} transition={spring} stroke="var(--foreground)" strokeWidth="2" strokeLinecap="round" fill="none" />
              <circle cx="9" cy="24" r="2.6" fill="var(--destructive)" opacity={mood > 0.4 ? 0.35 : 0} />
              <circle cx="31" cy="24" r="2.6" fill="var(--destructive)" opacity={mood > 0.4 ? 0.35 : 0} />
            </svg>
          </div>
        </motion.div>
        <div
          role="radiogroup"
          aria-label={label}
          onKeyDown={onKey}
          onFocus={() => setFocusWithin(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocusWithin(false)}
          onPointerLeave={() => setHover(null)}
          className="relative z-10 flex items-center gap-0.5 rounded-2xl border bg-card px-2 py-1.5 shadow-card"
        >
          {labels.map((word, i) => {
            const n = i + 1;
            const filled = (hover ?? value) >= n;
            const tabbable = value ? value === n : n === 1;
            return (
              <button
                key={word}
                ref={(el) => {
                  stars.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={value === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}, ${word}`}
                tabIndex={tabbable ? 0 : -1}
                onPointerEnter={() => setHover(n)}
                onClick={() => choose(n)}
                className="flex min-h-10 min-w-10 items-center justify-center rounded-xl outline-none touch-manipulation focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <motion.span
                  initial={false}
                  animate={{ scale: hover === n ? 1.18 : 1, rotate: hover === n ? -8 : 0 }}
                  transition={spring}
                  className="flex"
                >
                  <Star
                    style={{ width: size, height: size }}
                    className={cn("transition-colors duration-150", filled ? "fill-warning text-warning" : "fill-muted text-border")}
                    strokeWidth={1.5}
                  />
                </motion.span>
              </button>
            );
          })}
        </div>
      </div>
      <p aria-live="polite" className="h-5 text-sm font-medium text-muted-foreground">
        {shown ? labels[shown - 1] : "Hover to rate"}
      </p>
    </div>
  );
}
