// Loading state: one button that carries a whole async action. Press it and
// the label slides away for a spinner and "Deploying…", the button reshapes to
// fit, then it lands on a green check (or a red cross with a small shake) and
// returns to rest on its own. The button keeps its role and gains
// aria-busy while working; each state change is announced through a polite
// live region. Width changes are layout animations, so they work in RTL.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, LoaderCircle, Rocket, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type LoadingPhase = "idle" | "loading" | "success" | "error";

export type LoadingStateProps = {
  /** Runs when pressed. Resolve for success, reject for failure. Defaults to a fake 1.8s task. */
  action?: () => Promise<unknown>;
  labels?: Partial<Record<LoadingPhase, string>>;
  icon?: ReactNode;
  /** How long the success or error state stays before resetting, in ms. */
  holdMs?: number;
  /** Corner radius in px. */
  corner?: number;
  /** How lively the reshape is, 0–100. */
  bounce?: number;
  onPhaseChange?: (phase: LoadingPhase) => void;
  className?: string;
};

const DEFAULT_LABELS: Record<LoadingPhase, string> = {
  idle: "Deploy",
  loading: "Deploying…",
  success: "Deployed",
  error: "Failed, try again",
};

const fakeTask = () => new Promise((resolve) => window.setTimeout(resolve, 1800));

export function LoadingState({
  action = fakeTask,
  labels,
  icon = <Rocket className="size-4" />,
  holdMs = 1600,
  corner = 12,
  bounce = 40,
  onPhaseChange,
  className,
}: LoadingStateProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [phase, setPhase] = useState<LoadingPhase>("idle");
  const alive = useRef(true);
  const reset = useRef<number | undefined>(undefined);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(reset.current);
    };
  }, []);

  const go = (p: LoadingPhase) => {
    if (!alive.current) return;
    setPhase(p);
    onPhaseChange?.(p);
  };

  const run = async () => {
    if (phase === "loading") return;
    window.clearTimeout(reset.current);
    go("loading");
    let ok = true;
    try {
      await action();
    } catch {
      ok = false;
    }
    go(ok ? "success" : "error");
    reset.current = window.setTimeout(() => go("idle"), holdMs);
  };

  const spring = { type: "spring" as const, stiffness: 500, damping: 34 - bounce * 0.2 };
  const glyph: Record<LoadingPhase, ReactNode> = {
    idle: icon,
    loading: <LoaderCircle className="size-4 motion-safe:animate-spin" />,
    success: <Check className="size-4" strokeWidth={3} />,
    error: <X className="size-4" strokeWidth={3} />,
  };

  return (
    <>
      <motion.button
        type="button"
        layout
        onClick={run}
        aria-busy={phase === "loading"}
        aria-disabled={phase === "loading"}
        style={{ borderRadius: corner }}
        transition={{ layout: spring }}
        animate={phase === "error" ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
        className={cn(
          "relative inline-flex h-11 items-center justify-center overflow-hidden px-5 text-sm font-medium shadow-card outline-none transition-colors duration-300 focus-visible:ring-[3px] focus-visible:ring-ring/50",
          phase === "success" ? "bg-success text-primary-foreground" : phase === "error" ? "bg-destructive text-primary-foreground" : "bg-primary text-primary-foreground",
          phase === "loading" ? "cursor-progress" : "hover:brightness-110 active:scale-[0.98]",
          className,
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={phase}
            layout="position"
            className="flex items-center gap-2 whitespace-nowrap"
            initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -14, filter: "blur(4px)" }}
            transition={spring}
          >
            <motion.span
              initial={phase === "success" || phase === "error" ? { scale: 0, rotate: -30 } : false}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 600, damping: 18, delay: 0.05 }}
              className="flex"
            >
              {glyph[phase]}
            </motion.span>
            {text[phase]}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <span className="sr-only" aria-live="polite">
        {phase === "idle" ? "" : text[phase]}
      </span>
    </>
  );
}
