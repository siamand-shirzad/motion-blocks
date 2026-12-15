// Hold to delete: a destructive button that only fires if you mean it. Press
// and hold, and a red fill sweeps across from the inline start while the
// label inverts under it; let go early and the fill drains back. Hold to the
// end and it locks into a "Deleted" state. Works with Space or Enter held
// down as well as pointer and touch. The hold time is announced in the
// button's description, and the result in a live region.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Check, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type HoldDeleteProps = {
  label?: string;
  doneLabel?: string;
  onConfirm?: () => void;
  /** How long to hold, in ms. */
  duration?: number;
  /** Corner radius in px. */
  corner?: number;
  /** Return to the idle state this long after deleting, in ms (0 = stay). */
  resetAfter?: number;
  className?: string;
};

export function HoldDelete({ label = "Hold to delete", doneLabel = "Deleted", onConfirm, duration = 1500, corner = 12, resetAfter = 2200, className }: HoldDeleteProps) {
  const progress = useMotionValue(0);
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const run = useRef<ReturnType<typeof animate> | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [rtl, setRtl] = useState(false);
  const hint = useId();

  useLayoutEffect(() => {
    if (button.current) setRtl(getComputedStyle(button.current).direction === "rtl");
  }, []);

  // The fill and the inverted label are the same clip, so the text flips colour exactly at the edge.
  const clip = useTransform(progress, (p) => {
    const rest = `${(1 - p) * 100}%`;
    return rtl ? `inset(0 0 0 ${rest})` : `inset(0 ${rest} 0 0)`;
  });

  const confirm = useRef(onConfirm);
  confirm.current = onConfirm;
  useEffect(() => {
    if (!done || !resetAfter) return;
    const t = window.setTimeout(() => {
      setDone(false);
      progress.set(0);
    }, resetAfter);
    return () => window.clearTimeout(t);
  }, [done, resetAfter, progress]);
  useEffect(() => () => run.current?.stop(), []);

  const start = () => {
    if (done || holding) return;
    setHolding(true);
    run.current?.stop();
    const left = (1 - progress.get()) * duration;
    const controls = animate(progress, 1, { duration: left / 1000, ease: "linear" });
    run.current = controls;
    controls.then(() => {
      if (run.current !== controls || progress.get() < 1) return;
      setHolding(false);
      setDone(true);
      confirm.current?.();
    });
  };
  const cancel = () => {
    if (done) return;
    setHolding(false);
    run.current?.stop();
    // Drain back quickly with a soft spring.
    run.current = animate(progress, 0, { type: "spring", stiffness: 300, damping: 30 });
  };

  return (
    <>
      <motion.button
        ref={button}
        type="button"
        aria-describedby={hint}
        aria-disabled={done || undefined}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            start();
          }
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") cancel();
        }}
        onBlur={cancel}
        animate={{ scale: holding ? 0.97 : 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        style={{ borderRadius: corner }}
        className={cn(
          "relative h-11 w-48 select-none touch-none overflow-hidden border bg-card text-sm font-medium text-destructive shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          className,
        )}
      >
        <Face done={done} label={label} doneLabel={doneLabel} />
        <motion.span aria-hidden className="absolute inset-0 bg-destructive text-primary-foreground" style={{ clipPath: clip }}>
          <Face done={done} label={label} doneLabel={doneLabel} />
        </motion.span>
      </motion.button>
      <span id={hint} className="sr-only">
        Press and hold for {(duration / 1000).toFixed(1)} seconds to confirm.
      </span>
      <span className="sr-only" aria-live="polite">{done ? doneLabel : ""}</span>
    </>
  );
}

function Face({ done, label, doneLabel }: { done: boolean; label: string; doneLabel: string }) {
  return (
    <span className="absolute inset-0 flex items-center justify-center gap-2">
      <motion.span key={done ? "d" : "i"} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }} className="flex">
        {done ? <Check className="size-4" /> : <Trash className="size-4" />}
      </motion.span>
      {done ? doneLabel : label}
    </span>
  );
}
