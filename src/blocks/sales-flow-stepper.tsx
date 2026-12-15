// Sales flow stepper: the steps of one sale in a single row (products,
// quote, invoice, goods issue, delivery, payment). Finished steps show a
// check, and the track between them fills in each step's own colour; the
// current step glows softly and is the one primary action: press it to move
// the sale on (the check pops in, the track fills, the next step lights up).
// Finished steps are buttons too, to open their document. Each step carries a
// short detail line (a document number, "2 of 3 delivered", "$1,200 due").
// It is a <nav><ol> with aria-current="step" on the current step; the fill
// grows from the inline start, so the whole row mirrors in RTL. Steps squeeze
// to a compact row on narrow containers and scroll if they must.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type SalesStep = {
  id: string;
  label: string;
  /** Detail once the step is done (a document number). */
  doneDetail?: string;
  /** Detail while it's the current step ("Ready to issue"). */
  currentDetail?: string;
  /** CSS colour for this step's tone. */
  color?: string;
};

export type SalesFlowStepperProps = {
  steps?: SalesStep[];
  /** Index of the current step; steps before it are done. steps.length = all done. */
  current?: number;
  defaultCurrent?: number;
  /** Pressing the current step. Uncontrolled steppers advance on their own. */
  onAdvance?: (nextIndex: number, step: SalesStep) => void;
  /** Pressing a finished step. */
  onOpen?: (step: SalesStep, index: number) => void;
  showDetails?: boolean;
  /** Overshoot of the check and the fill, 0–100. */
  bounce?: number;
  /** Smaller circles and labels. */
  compact?: boolean;
  label?: string;
  className?: string;
};

export const SALES_STEPS: SalesStep[] = [
  { id: "products", label: "Products", doneDetail: "6 lines", currentDetail: "Pick items", color: "var(--chart-1)" },
  { id: "quote", label: "Quote", doneDetail: "Q-1042", currentDetail: "Ready to send", color: "var(--chart-4)" },
  { id: "invoice", label: "Invoice", doneDetail: "INV-2048", currentDetail: "Ready to issue", color: "var(--chart-1)" },
  { id: "issue", label: "Goods issue", doneDetail: "GI-0871", currentDetail: "Pick & pack", color: "var(--chart-3)" },
  { id: "delivery", label: "Delivery", doneDetail: "Handed over", currentDetail: "On the way", color: "var(--chart-2)" },
  { id: "payment", label: "Payment", doneDetail: "Settled", currentDetail: "$12,480 due", color: "var(--success)" },
];

export function SalesFlowStepper({
  steps = SALES_STEPS,
  current: controlled,
  defaultCurrent = 2,
  onAdvance,
  onOpen,
  showDetails = true,
  bounce = 35,
  compact = false,
  label = "Sales flow",
  className,
}: SalesFlowStepperProps) {
  const [inner, setInner] = useState(defaultCurrent);
  const current = controlled ?? inner;
  const spring = { type: "spring" as const, stiffness: 380, damping: 30 - bounce * 0.18 };
  const size = compact ? 28 : 34;

  return (
    <nav aria-label={label} className={cn("w-full overflow-x-auto rounded-2xl border bg-card px-2 py-3 shadow-card sm:px-4", className)}>
      <ol className="flex min-w-max sm:min-w-0">
        {steps.map((step, i) => {
          const state = i < current ? "done" : i === current ? "current" : "todo";
          const color = step.color ?? "var(--primary)";
          const detail = state === "done" ? step.doneDetail : state === "current" ? step.currentDetail : undefined;
          const press = state === "current" ? () => {
            setInner(i + 1);
            onAdvance?.(i + 1, step);
          } : state === "done" && onOpen ? () => onOpen(step, i) : undefined;
          return (
            <li key={step.id} aria-current={state === "current" ? "step" : undefined} className={cn("relative flex-1", compact ? "min-w-14" : "min-w-20")} style={{ color }}>
              {i < steps.length - 1 && (
                <span aria-hidden className="absolute h-0.5 overflow-hidden rounded-full bg-border" style={{ top: size / 2 + 2, insetInlineStart: `calc(50% + ${size / 2 + 6}px)`, width: `calc(100% - ${size + 12}px)` }}>
                  <motion.span className="absolute inset-y-0 start-0 bg-current" initial={false} animate={{ width: state === "done" ? "100%" : "0%" }} transition={{ ...spring, delay: state === "done" ? 0.12 : 0 }} />
                </span>
              )}
              <button
                type="button"
                disabled={!press}
                onClick={press}
                title={state === "current" ? `Continue: ${step.label}` : state === "done" ? `Open ${step.label}` : undefined}
                className={cn(
                  "group flex w-full flex-col items-center gap-1 rounded-xl px-1 pb-1 pt-[3px] text-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  press ? "cursor-pointer" : "cursor-default",
                )}
              >
                <motion.span
                  className="relative grid place-items-center rounded-full border-2 text-xs font-semibold tabular-nums"
                  style={{ width: size, height: size }}
                  initial={false}
                  animate={{
                    backgroundColor: state === "done" ? color : "var(--card)",
                    borderColor: state === "todo" ? "var(--border)" : color,
                    boxShadow: state === "current" ? `0 0 0 5px color-mix(in oklab, ${color} 18%, transparent)` : "0 0 0 0px transparent",
                  }}
                  whileHover={press ? { scale: 1.08 } : undefined}
                  whileTap={press ? { scale: 0.92 } : undefined}
                  transition={spring}
                >
                  {state === "current" && <span aria-hidden className="absolute -inset-[5px] rounded-full border border-current opacity-40 motion-safe:animate-ping [animation-duration:2.2s]" />}
                  <AnimatePresence mode="popLayout" initial={false}>
                    {state === "done" ? (
                      <motion.span key="check" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 18 - bounce * 0.08 }}>
                        <Check className="size-4 text-card" strokeWidth={3} aria-label="Done" />
                      </motion.span>
                    ) : (
                      <motion.span key="n" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} className={state === "todo" ? "text-muted-foreground" : undefined}>
                        {i + 1}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.span>
                <span className={cn("max-w-full truncate leading-5 underline-offset-4", compact ? "text-[11px]" : "text-xs sm:text-sm", state === "todo" ? "font-medium text-muted-foreground" : "font-semibold text-foreground", press && "group-hover:underline")}>
                  {step.label}
                </span>
                {showDetails && (
                  <span className="relative h-4 w-full overflow-hidden text-[11px] leading-4">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {detail && (
                        <motion.span key={`${state}-${detail}`} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.2 }} className={cn("absolute inset-x-0 truncate tabular-nums", state === "done" ? "text-muted-foreground" : "font-medium")}>
                          {detail}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
