// AI recommendation card: a suggestion from an agent with a confidence meter.
// The meter fills with a spring while its percentage counts up, and its tone
// follows the value (low = warning, high = success). "Why?" opens the reasons
// with a height spring and a staggered list, Accept confirms the suggestion,
// Dismiss folds it away with Undo.
//
// Accessibility: the meter is a role="meter" with its value and text; Why? is a
// disclosure button with aria-expanded; results are announced via a polite
// live region. Counting and springs are skipped under prefers-reduced-motion.

import { useEffect, useId, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Lightbulb, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type AiRecommendationCardProps = {
  title?: string;
  summary?: string;
  /** 0 to 100. */
  confidence?: number;
  reasons?: string[];
  onAccept?: () => void;
  onDismiss?: () => void;
  sound?: boolean;
  className?: string;
};

const spring = { type: "spring", stiffness: 380, damping: 32 } as const;

export function AiRecommendationCard({
  title = "Move the Berlin launch to Thursday",
  summary = "Shifting by two days avoids the transit strike and keeps the press embargo intact.",
  confidence = 86,
  reasons = [
    "A rail strike is announced for Tuesday and Wednesday, affecting 4 of 6 attendees.",
    "The press embargo lifts Thursday at 09:00, so a Thursday event gets first coverage.",
    "The venue has a free slot, and the cancellation fee is waived before Friday.",
  ],
  onAccept,
  onDismiss,
  sound = true,
  className,
}: AiRecommendationCardProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const [state, setState] = useState<"idle" | "accepted" | "dismissed">("idle");
  const [why, setWhy] = useState(false);
  const [shown, setShown] = useState(reduce ? Math.round(confidence) : 0);
  const value = useMotionValue(reduce ? confidence : 0);
  useMotionValueEvent(value, "change", (v) => setShown(Math.round(v)));
  useEffect(() => {
    if (reduce) {
      value.set(confidence);
      return;
    }
    const c = animate(value, confidence, { type: "spring", stiffness: 90, damping: 20, restDelta: 0.1 });
    return () => c.stop();
  }, [confidence, reduce, value]);

  const tone = confidence >= 75 ? "bg-success" : confidence >= 50 ? "bg-primary" : "bg-warning";
  const word = confidence >= 75 ? "High confidence" : confidence >= 50 ? "Moderate confidence" : "Low confidence";

  return (
    <motion.div layout transition={spring} style={{ borderRadius: 24 }} className={cn("w-80 max-w-full overflow-hidden border bg-card shadow-card", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        {state === "dismissed" ? (
          <motion.div key="gone" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 px-4 py-3">
            <p className="flex-1 text-xs text-muted-foreground">Suggestion dismissed.</p>
            <button type="button" onClick={() => { if (sound) playSound("open"); setState("idle"); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Undo2 className="size-3.5" /> Undo
            </button>
          </motion.div>
        ) : (
          <motion.div key="card" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Lightbulb className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Suggestion</p>
                <p className="text-sm font-medium leading-snug">{title}</p>
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{summary}</p>

            <div className="mt-3">
              <div className="mb-1.5 flex items-baseline justify-between text-xs">
                <span className="text-muted-foreground">{word}</span>
                <span className="font-medium tabular-nums" dir="ltr">{shown}%</span>
              </div>
              <div role="meter" aria-label="Confidence" aria-valuemin={0} aria-valuemax={100} aria-valuenow={confidence} aria-valuetext={`${confidence} percent, ${word.toLowerCase()}`} className="h-2 overflow-hidden rounded-full bg-muted">
                <motion.div className={cn("h-full origin-left rounded-full rtl:origin-right", tone)} initial={false} animate={{ width: `${confidence}%` }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 90, damping: 20 }} />
              </div>
            </div>

            <button type="button" aria-expanded={why} aria-controls={`${uid}-why`} onClick={() => { if (sound) playSound(why ? "close" : "open"); setWhy((w) => !w); }} className="mt-2 inline-flex min-h-10 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Why?
              <ChevronDown className={cn("size-3.5 transition-transform", why && "rotate-180")} />
            </button>
            <AnimatePresence initial={false}>
              {why && (
                <motion.ul id={`${uid}-why`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
                  {reasons.map((r, i) => (
                    <motion.li key={r} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.05 + i * 0.06 }} className="flex gap-2 py-1 text-xs leading-relaxed text-muted-foreground">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/60" />
                      <span>{r}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>

            <div role="status" aria-live="polite" className="mt-3 flex items-center justify-end gap-2">
              {state === "accepted" ? (
                <motion.span initial={reduce ? false : { scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-success/15 px-4 text-sm font-medium text-success">
                  <Check className="size-4" /> Accepted
                </motion.span>
              ) : (
                <>
                  <button type="button" onClick={() => { if (sound) playSound("close"); setState("dismissed"); onDismiss?.(); }} className="min-h-10 rounded-full px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    Dismiss
                  </button>
                  <button type="button" onClick={() => { if (sound) playSound("success"); setState("accepted"); onAccept?.(); }} className="min-h-10 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    Accept
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
