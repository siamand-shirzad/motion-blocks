// Pay button: a checkout button that tells the whole story of a payment.
// Press "Pay $49.00" and it draws in to a round spinner while the charge is
// processing, then either blooms open green with a hand-drawn tick ("Paid")
// or gives a short shake and reads "Card declined" before settling back.
// The width morphs between states with a layout spring. The button is busy
// (aria-busy) while processing and the outcome is announced politely.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { CreditCard, LoaderCircle, X } from "lucide-react";

import { cn } from "@/lib/cn";

type Phase = "idle" | "processing" | "paid" | "declined";

export type PayButtonProps = {
  amount?: string;
  /** Resolve to true when the charge goes through. Defaults to a simulated charge. */
  onPay?: () => Promise<boolean>;
  /** Simulated processing time when onPay is not given, in ms. */
  processing?: number;
  /** What the simulated charge returns. */
  outcome?: "success" | "declined";
  /** Corner radius in px when not round. */
  corner?: number;
  /** How lively the morphs are, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

export function PayButton({ amount = "$49.00", onPay, processing = 1600, outcome = "success", corner = 14, bounce = 35, className }: PayButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [scope, shake] = useAnimate<HTMLButtonElement>();
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const pay = async () => {
    if (phase !== "idle") return;
    setPhase("processing");
    const ok = onPay ? await onPay().catch(() => false) : await new Promise<boolean>((r) => (timer.current = window.setTimeout(() => r(outcome === "success"), processing)));
    setPhase(ok ? "paid" : "declined");
    if (!ok) shake(scope.current, { x: [0, -8, 7, -5, 3, 0] }, { duration: 0.42 });
    timer.current = window.setTimeout(() => setPhase("idle"), ok ? 2400 : 1900);
  };

  const spring = { type: "spring" as const, stiffness: 380, damping: 32 - bounce * 0.2 };
  const round = phase === "processing";

  return (
    <>
      <motion.button
        ref={scope}
        layout
        type="button"
        onClick={pay}
        aria-busy={round}
        aria-label={round ? "Processing payment" : undefined}
        whileTap={phase === "idle" ? { scale: 0.97 } : undefined}
        transition={spring}
        style={{ borderRadius: round ? 999 : corner }}
        className={cn(
          "relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden text-sm font-semibold shadow-raised transition-colors duration-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          round ? "w-12 px-0" : "px-6",
          phase === "paid" ? "bg-success text-primary-foreground" : phase === "declined" ? "bg-destructive text-primary-foreground" : "bg-foreground text-background",
          className,
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={phase}
            layout="position"
            className="inline-flex items-center gap-2 whitespace-nowrap"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }}
            transition={spring}
          >
            {phase === "idle" && (
              <>
                <CreditCard className="size-4" aria-hidden />
                Pay <span dir="ltr" className="tabular-nums">{amount}</span>
              </>
            )}
            {phase === "processing" && <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden />}
            {phase === "paid" && (
              <>
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                  <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.12, ease: "easeOut" }} />
                </svg>
                Paid <span dir="ltr" className="tabular-nums">{amount}</span>
              </>
            )}
            {phase === "declined" && (
              <>
                <X className="size-4" aria-hidden />
                Card declined
              </>
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <span className="sr-only" aria-live="polite">
        {phase === "paid" ? `Payment of ${amount} complete` : phase === "declined" ? "Card declined" : ""}
      </span>
    </>
  );
}
