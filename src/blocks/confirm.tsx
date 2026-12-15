// Confirm: a destructive button that asks before it acts, in one of two ways.
// "inline": the first press stretches the button into a small confirm bar
// ("Delete Atlas?" · Cancel · Delete) with a draining timer line; if you do
// nothing it folds back on its own. "hold": press and hold; a fill sweeps
// across the button while you hold and drains back if you let go early.
// Either way, success turns the button into a tick and a short message, then
// it resets.
// Accessibility: real buttons throughout. Inline mode moves focus to Cancel
// (the safe choice) when it opens and Escape cancels. Hold mode works with a
// held Space or Enter and is labelled "Hold to …". The result is announced in
// a polite live region. Timers and animations stop on unmount.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from "motion/react";
import { Check, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type ConfirmProps = {
  /** Text on the resting button. */
  label?: string;
  /** Question in the confirm bar. */
  question?: string;
  /** Text after it is done. */
  doneLabel?: string;
  mode?: "inline" | "hold";
  /** How long to hold in hold mode, in ms. */
  holdDuration?: number;
  /** How long the confirm bar waits before folding back, in ms. */
  timeout?: number;
  onConfirm?: () => void;
  className?: string;
};

type Phase = "idle" | "asking" | "done";

export function Confirm({
  label = "Delete project",
  question = "Delete this project?",
  doneLabel = "Deleted",
  mode = "inline",
  holdDuration = 1200,
  timeout = 4000,
  onConfirm,
  className,
}: ConfirmProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [rtl, setRtl] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const fill = useMotionValue(0);
  const fillAnim = useRef<AnimationPlaybackControls | null>(null);
  const width = useTransform(fill, (v) => `${v * 100}%`);

  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clearAll = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(
    () => () => {
      clearAll();
      fillAnim.current?.stop();
    },
    [],
  );

  // Inline: fold back after the timeout; focus the safe choice.
  useEffect(() => {
    if (phase !== "asking") return;
    requestAnimationFrame(() => cancelBtn.current?.focus());
    const t = window.setTimeout(() => setPhase("idle"), timeout);
    return () => window.clearTimeout(t);
  }, [phase, timeout]);

  const finish = () => {
    clearAll();
    setPhase("done");
    onConfirm?.();
    later(() => {
      setPhase("idle");
      fill.set(0);
    }, 1800);
  };
  const cancel = () => {
    setPhase("idle");
    requestAnimationFrame(() => main.current?.focus());
  };

  // Hold mode.
  const startHold = () => {
    if (phase !== "idle") return;
    fillAnim.current?.stop();
    fillAnim.current = animate(fill, 1, {
      duration: (holdDuration / 1000) * (1 - fill.get()),
      ease: "linear",
      onComplete: finish,
    });
  };
  const endHold = () => {
    if (fill.get() >= 1 || phase !== "idle") return;
    fillAnim.current?.stop();
    fillAnim.current = animate(fill, 0, { type: "spring", stiffness: 300, damping: 30 });
  };

  const spring = { type: "spring", stiffness: 480, damping: 34 } as const;
  const destructiveText = "text-destructive";

  return (
    <div ref={root} className={cn("inline-flex", className)} onKeyDown={(e) => e.key === "Escape" && phase === "asking" && cancel()}>
      <motion.div
        layout
        transition={spring}
        style={{ borderRadius: 999 }}
        className={cn(
          "relative flex h-12 items-center overflow-hidden border shadow-card",
          phase === "done" ? "border-transparent bg-success/15" : phase === "asking" ? "bg-card" : "bg-card",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {phase === "idle" && (
            <motion.button
              key="idle"
              ref={main}
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
              aria-label={mode === "hold" ? `Hold to ${label.toLowerCase()}` : label}
              onClick={mode === "inline" ? () => setPhase("asking") : undefined}
              onPointerDown={mode === "hold" ? (e) => e.button === 0 && startHold() : undefined}
              onPointerUp={mode === "hold" ? endHold : undefined}
              onPointerLeave={mode === "hold" ? endHold : undefined}
              onPointerCancel={mode === "hold" ? endHold : undefined}
              onContextMenu={(e) => mode === "hold" && e.preventDefault()}
              onKeyDown={(e) => {
                if (mode !== "hold" || (e.key !== " " && e.key !== "Enter")) return;
                e.preventDefault();
                if (!e.repeat) startHold();
              }}
              onKeyUp={(e) => mode === "hold" && (e.key === " " || e.key === "Enter") && endHold()}
              className={cn("relative flex h-full items-center gap-2 px-4 text-sm font-medium select-none touch-manipulation focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", destructiveText)}
            >
              {mode === "hold" && (
                <motion.span aria-hidden className="absolute inset-y-0 bg-destructive/15" style={{ width, [rtl ? "right" : "left"]: 0 }} />
              )}
              <Trash className="relative size-4" />
              <span className="relative whitespace-nowrap">{mode === "hold" ? `Hold to ${label.toLowerCase()}` : label}</span>
            </motion.button>
          )}

          {phase === "asking" && (
            <motion.div
              key="ask"
              role="group"
              aria-label={question}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.06 } }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="relative flex h-full items-center gap-1 ps-4 pe-1"
            >
              <span className="me-1 text-sm font-medium whitespace-nowrap">{question}</span>
              <button
                ref={cancelBtn}
                type="button"
                onClick={cancel}
                className="h-10 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Cancel
              </button>
              <motion.button
                type="button"
                onClick={finish}
                whileTap={{ scale: 0.94 }}
                className="h-10 rounded-full bg-destructive px-3.5 text-sm font-medium text-background shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Delete
              </motion.button>
              {/* Time left before it folds back. */}
              <motion.span
                aria-hidden
                className="absolute inset-x-4 bottom-0 h-0.5 origin-left rounded-full bg-destructive/50 rtl:origin-right"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: timeout / 1000, ease: "linear" }}
              />
            </motion.div>
          )}

          {phase === "done" && (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={spring}
              className="flex h-full items-center gap-2 px-4 text-sm font-medium text-success"
            >
              <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 600, damping: 16, delay: 0.05 }} className="flex size-5 items-center justify-center rounded-full bg-success text-background">
                <Check className="size-3" strokeWidth={3.5} />
              </motion.span>
              {doneLabel}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <span className="sr-only" aria-live="polite">
        {phase === "done" ? doneLabel : ""}
      </span>
    </div>
  );
}
