// Slide to confirm: a pill with a handle you drag to the far end to approve
// something that deserves more than a tap (a payment, a deletion). The hint
// text shimmers and fades as the handle travels, a tint fills in behind it,
// and letting go short of the threshold springs it home. Past the threshold it
// glides to the end, shows a spinner while `onConfirm` runs, then turns into a
// success state. The handle is a real <button>: Enter or Space confirms
// without dragging. It mirrors in RTL (the handle starts on the right).

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Check, ChevronsRight, LoaderCircle } from "lucide-react";

import { cn } from "@/lib/cn";

export type SlideConfirmProps = {
  /** Shown in the track before confirming. */
  label?: string;
  /** Shown once confirmed. */
  confirmedLabel?: string;
  /** Runs when the slide completes; the spinner shows until it settles. */
  onConfirm?: () => void | Promise<void>;
  /** How far (in %) the handle must travel before letting go confirms. */
  threshold?: number;
  /** How lively the handle springs home, 0 (none) to 100. */
  bounce?: number;
  /** Return to the start this many ms after success; 0 stays confirmed. */
  resetAfter?: number;
  disabled?: boolean;
  className?: string;
};

type Phase = "idle" | "busy" | "done";
const PAD = 4;
const HANDLE = 48;

export function SlideConfirm({
  label = "Slide to confirm",
  confirmedLabel = "Confirmed",
  onConfirm,
  threshold = 80,
  bounce = 45,
  resetAfter = 2200,
  disabled,
  className,
}: SlideConfirmProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const range = useRef({ max: 200, sign: 1 });
  const drag = useRef<{ id: number; start: number; from: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  const measure = () => {
    const el = track.current;
    if (!el) return;
    range.current = { max: Math.max(1, el.clientWidth - HANDLE - PAD * 2), sign: getComputedStyle(el).direction === "rtl" ? -1 : 1 };
  };
  // Progress 0..1 along the track, whichever way it runs.
  const progress = useTransform(x, (v) => Math.min(1, Math.max(0, (v * range.current.sign) / range.current.max)));
  const hintOpacity = useTransform(progress, [0, 0.6], [1, 0]);
  const tint = useTransform(progress, (p) => HANDLE + PAD + p * range.current.max);

  const springHome = () => {
    if (reduce) x.jump(0);
    else animate(x, 0, { type: "spring", stiffness: 520, damping: 34 - bounce * 0.22 });
  };
  const confirm = async () => {
    measure();
    setPhase("busy");
    const end = range.current.max * range.current.sign;
    if (reduce) x.jump(end);
    else await animate(x, end, { type: "spring", stiffness: 420, damping: 32 });
    try {
      await onConfirm?.();
      if (!mounted.current) return;
      setPhase("done");
      if (resetAfter > 0) {
        timer.current = window.setTimeout(() => {
          setPhase("idle");
          springHome();
        }, resetAfter);
      }
    } catch {
      if (!mounted.current) return;
      setPhase("idle");
      springHome();
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || phase !== "idle" || (e.pointerType === "mouse" && e.button !== 0)) return;
    measure();
    x.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, start: e.clientX, from: x.get() };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const { max, sign } = range.current;
    const along = (d.from + e.clientX - d.start) * sign;
    // A little resistance past the end, none before it.
    const clamped = along < 0 ? 0 : along > max ? max + (along - max) * 0.15 : along;
    x.set(Math.min(clamped, max + 12) * sign);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (progress.get() * 100 >= threshold) void confirm();
    else springHome();
  };

  const done = phase === "done";
  return (
    <div
      ref={track}
      className={cn(
        "relative h-14 w-full max-w-xs overflow-hidden rounded-full border bg-muted shadow-card transition-colors duration-500 select-none",
        done && "border-success bg-success",
        disabled && "opacity-60",
        className,
      )}
    >
      <motion.div aria-hidden className={cn("absolute inset-y-0 start-0 rounded-full bg-primary/15 transition-opacity", done && "opacity-0")} style={{ width: tint }} />
      <motion.div aria-hidden className="absolute inset-0 flex items-center justify-center ps-12 text-sm font-medium" style={{ opacity: hintOpacity }}>
        <Shimmer text={label} still={!!reduce || phase !== "idle"} />
      </motion.div>
      <AnimatePresence>
        {done && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-semibold text-primary-foreground"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 26 }}
            role="status"
          >
            <Check className="size-4" strokeWidth={3} /> {confirmedLabel}
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        type="button"
        aria-label={`${label}. Press Enter to confirm.`}
        disabled={disabled || phase !== "idle"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (phase === "idle" && !disabled) void confirm();
          }
        }}
        onClick={(e) => e.preventDefault()}
        style={{ x, width: HANDLE, height: HANDLE, insetInlineStart: PAD }}
        animate={{ opacity: done ? 0 : 1, scale: done ? 0.6 : 1 }}
        whileTap={phase === "idle" ? { scale: 0.94 } : undefined}
        className="absolute top-1 flex touch-none items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 enabled:cursor-grab enabled:active:cursor-grabbing"
      >
        {phase === "busy" ? <LoaderCircle className="size-5 motion-safe:animate-spin" /> : <ChevronsRight className="size-5 rtl:-scale-x-100" />}
      </motion.button>
    </div>
  );
}

/** Label with a soft highlight sweeping across it. */
function Shimmer({ text, still }: { text: string; still: boolean }) {
  return (
    <motion.span
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage: "linear-gradient(100deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%)",
        backgroundSize: "250% 100%",
        backgroundPosition: "100% 0",
      }}
      animate={still ? { backgroundPosition: "100% 0" } : { backgroundPosition: ["100% 0", "-50% 0"] }}
      transition={still ? { duration: 0 } : { duration: 2.4, ease: "linear", repeat: Infinity, repeatDelay: 0.6 }}
    >
      {text}
    </motion.span>
  );
}
