// Generate: an AI action button. Press it and a band of colour starts racing
// around its edge while the label steps through what the model is doing
// (each swap blurs through); when the work finishes, the button settles into
// a check and throws a small burst of sparkles, then returns to rest. It is a
// real <button> with aria-busy, and each phase is announced politely. Under
// reduced motion the edge stays still and there is no burst.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

export type GenerateProps = {
  label?: string;
  /** What the button says while it works, in order. */
  phases?: string[];
  /** Total working time in seconds (simulated when onGenerate is not given). */
  duration?: number;
  /** Do the real work; the button stays busy until it resolves. */
  onGenerate?: () => Promise<void>;
  /** Sparkles in the finishing burst. */
  sparkles?: number;
  /** How lively the button reacts, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

type State = "idle" | "busy" | "done";

function Star({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 10 10" className={className} style={style} aria-hidden>
      <path d="M5 0 C5.4 3.6 6.4 4.6 10 5 C6.4 5.4 5.4 6.4 5 10 C4.6 6.4 3.6 5.4 0 5 C3.6 4.6 4.6 3.6 5 0Z" fill="currentColor" />
    </svg>
  );
}

export function Generate({
  label = "Generate summary",
  phases = ["Reading the thread…", "Finding key points…", "Writing summary…"],
  duration = 3.6,
  onGenerate,
  sparkles = 10,
  bounce = 45,
  className,
}: GenerateProps) {
  const [state, setState] = useState<State>("idle");
  const [phase, setPhase] = useState(0);
  const [burst, setBurst] = useState(0);
  const reduce = useReducedMotion();
  const timers = useRef<number[]>([]);
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const finish = () => {
    clear();
    setState("done");
    setBurst((b) => b + 1);
    timers.current.push(window.setTimeout(() => setState("idle"), 1600));
  };
  const run = async () => {
    if (state !== "idle") return;
    setState("busy");
    setPhase(0);
    const per = (duration * 1000) / phases.length;
    phases.forEach((_, i) => i > 0 && timers.current.push(window.setTimeout(() => setPhase(i), per * i)));
    if (onGenerate) {
      try {
        await onGenerate();
      } finally {
        finish();
      }
    } else timers.current.push(window.setTimeout(finish, duration * 1000));
  };

  const text = state === "busy" ? phases[phase] : state === "done" ? "Summary ready" : label;
  const spring = { type: "spring" as const, stiffness: 420, damping: 26 - bounce * 0.16 };

  return (
    <div className={cn("relative inline-flex", className)}>
      <motion.button
        type="button"
        onClick={run}
        aria-busy={state === "busy"}
        layout
        transition={spring}
        whileTap={state === "idle" ? { scale: 0.95 } : undefined}
        className={cn(
          "relative flex h-12 items-center gap-2 overflow-hidden rounded-full px-5 text-sm font-semibold shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          state === "done" ? "bg-success text-primary-foreground" : state === "busy" ? "text-foreground" : "bg-primary text-primary-foreground",
        )}
        style={{ borderRadius: 999 }}
      >
        {/* The racing edge: a spinning conic gradient behind a card-coloured inset. */}
        {state === "busy" && (
          <>
            <motion.span
              aria-hidden
              className="absolute top-1/2 left-1/2 aspect-square w-[180%] -translate-x-1/2 -translate-y-1/2"
              style={{ background: "conic-gradient(from 0deg, var(--chart-1), var(--chart-4), var(--chart-3), var(--chart-2), var(--chart-1))" }}
              animate={reduce ? undefined : { rotate: 360 }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
            />
            <span aria-hidden className="absolute inset-[2px] rounded-full bg-card" />
          </>
        )}
        <motion.span layout="position" className="relative flex size-4 items-center justify-center">
          <AnimatePresence mode="popLayout" initial={false}>
            {state === "done" ? (
              <motion.span key="check" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={spring}>
                <Check className="size-4" strokeWidth={3} />
              </motion.span>
            ) : (
              <motion.span
                key="spark"
                initial={{ scale: 0 }}
                animate={state === "busy" && !reduce ? { scale: [1, 0.75, 1], rotate: [0, 90, 180] } : { scale: 1, rotate: 0 }}
                exit={{ scale: 0 }}
                transition={state === "busy" ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" } : spring}
                className={state === "busy" ? "text-primary" : undefined}
              >
                <Sparkles className="size-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
        <motion.span layout="position" className="relative" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={text}
              className="block whitespace-nowrap"
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              transition={{ duration: 0.25 }}
            >
              {text}
            </motion.span>
          </AnimatePresence>
        </motion.span>
      </motion.button>

      {/* Finishing burst. */}
      {!reduce && burst > 0 && (
        <div key={burst} aria-hidden className="pointer-events-none absolute inset-0">
          {Array.from({ length: sparkles }, (_, i) => {
            const a = (i / sparkles) * Math.PI * 2 + (burst % 2) * 0.3;
            const d = 46 + (i % 3) * 14;
            const size = 8 + (i % 3) * 3;
            return (
              <motion.span
                key={i}
                className="absolute top-1/2 left-1/2"
                style={{ color: `var(--chart-${(i % 5) + 1})`, marginLeft: -size / 2, marginTop: -size / 2 }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{ x: Math.cos(a) * d * 1.6, y: Math.sin(a) * d * 0.7, scale: [0, 1, 0.4], opacity: [1, 1, 0], rotate: 180 }}
                transition={{ duration: 0.8, ease: [0.2, 0.7, 0.3, 1] }}
              >
                <Star style={{ width: size, height: size }} />
              </motion.span>
            );
          })}
        </div>
      )}
    </div>
  );
}
