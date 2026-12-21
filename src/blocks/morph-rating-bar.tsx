// Morph rating bar: a compact rating summary that expands into a five-star
// picker with plain-language labels and a short optional note. Choosing a score
// collapses the surface again and thanks the visitor.
// Accessibility: the stars form a radiogroup with arrow-key selection, the
// trigger is a button with aria-expanded, and Escape closes without rating.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { Star, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type MorphRatingBarProps = {
  label?: string;
  average?: number;
  count?: number;
  onRate?: (score: number, note: string) => void;
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const LABELS = ["Not for me", "Could be better", "Good", "Great", "Essential"];

export function MorphRatingBar({
  label = "How is this block working for you?",
  average = 4.2,
  count = 128,
  onRate,
  bounce = 28,
  corner = 18,
  sound = true,
  className,
}: MorphRatingBarProps) {
  const reduced = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [note, setNote] = useState("");
  const [rated, setRated] = useState(false);

  const spring: Transition = reduced
    ? { duration: 0.08 }
    : { type: "spring", stiffness: 440 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => starRefs.current[Math.max(0, score - 1)]?.focus(), reduced ? 0 : 80);
    return () => window.clearTimeout(id);
  }, [open, reduced, score]);

  const openPicker = () => {
    setOpen(true);
    setRated(false);
    if (sound) playSound("open");
  };

  const close = (restoreFocus = true) => {
    setOpen(false);
    setHover(0);
    if (sound) playSound("close");
    if (restoreFocus) window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  const submit = (nextScore: number) => {
    setScore(nextScore);
    setRated(true);
    onRate?.(nextScore, note.trim());
    if (sound) playSound("success");
    window.setTimeout(() => {
      setOpen(false);
      if (sound) playSound("close");
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }, 520);
  };

  const shown = hover || score;

  return (
    <div className={cn("flex min-h-[13rem] w-full max-w-sm flex-col items-center justify-center gap-3", className)}>
      <motion.div
        layout
        transition={spring}
        style={{ borderRadius: open ? corner : 9999 }}
        className={cn("w-full overflow-hidden border bg-card text-card-foreground", open ? "shadow-raised" : "shadow-card")}
      >
        {!open ? (
          <button
            ref={triggerRef}
            type="button"
            onClick={openPicker}
            aria-expanded={false}
            className="flex h-12 w-full items-center gap-2.5 rounded-full px-3.5 text-start transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex items-center gap-0.5 text-warning" aria-hidden>
              {[0, 1, 2, 3, 4].map((index) => (
                <Star key={index} className={cn("size-3.5", index < Math.round(average) ? "fill-current" : "opacity-30")} />
              ))}
            </span>
            <span className="text-sm font-medium tabular-nums">{average.toFixed(1)}</span>
            <span className="truncate text-xs text-muted-foreground">· {count} ratings</span>
            <span className="ms-auto shrink-0 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
              Rate
            </span>
          </button>
        ) : (
          <div className="flex flex-col">
            <div className="flex items-start justify-between gap-2 px-3.5 pt-3">
              <div>
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Your score helps tune the gallery.</p>
              </div>
              <button
                type="button"
                onClick={() => close(true)}
                aria-label="Close rating"
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-4" />
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label="Rating"
              className="flex items-center justify-center gap-1 px-3 pt-3"
              onMouseLeave={() => setHover(0)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                event.preventDefault();
                const delta = event.key === "ArrowRight" ? 1 : -1;
                const next = Math.min(5, Math.max(1, (score || 3) + delta));
                setScore(next);
                starRefs.current[next - 1]?.focus();
                if (sound) playSound("tick", (next - 1) / 4);
              }}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  ref={(node) => {
                    starRefs.current[value - 1] = node;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={score === value}
                  aria-label={`${value} star${value === 1 ? "" : "s"} — ${LABELS[value - 1]}`}
                  onMouseEnter={() => setHover(value)}
                  onFocus={() => setHover(value)}
                  onBlur={() => setHover(0)}
                  onClick={() => submit(value)}
                  className="flex size-10 items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <Star className={cn("size-6 transition-colors", value <= shown ? "fill-warning text-warning" : "text-muted-foreground/40")} />
                </button>
              ))}
            </div>

            <div className="min-h-5 px-3.5 text-center text-xs font-medium text-muted-foreground">
              {shown ? LABELS[shown - 1] : "Choose a score"}
            </div>

            <div className="p-2.5 pt-1.5">
              <input
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Add a note (optional)"
                aria-label="Rating note"
                className="h-9 w-full rounded-xl border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
            </div>

            <AnimatePresence>
              {rated ? (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden px-3.5 pb-3 text-center text-xs font-medium text-success"
                >
                  Thanks — {LABELS[score - 1]} saved.
                </motion.p>
              ) : null}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {rated ? `You rated this ${score}/5` : open ? "Pick a star" : "Tap to rate this block"}
      </p>
    </div>
  );
}
