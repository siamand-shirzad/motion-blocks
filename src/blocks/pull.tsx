// Pull to refresh: a card with its own scrolling list. When the list is at the
// top, drag it down (finger, pen or mouse) and the content follows with
// growing resistance while the card stretches slightly; a ring of dots lights
// up one by one as you near the line. Let go past it and the ring spins while
// `onRefresh` runs, shows a check, then everything springs back. Short pulls
// just spring back, and a drag never fires a click on the row under it.
// The status is announced through a live region; with reduced motion the
// ring doesn't spin.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type PullProps = {
  onRefresh?: () => Promise<unknown> | void;
  children?: ReactNode;
  /** Pull distance (px, after resistance) that triggers a refresh. */
  threshold?: number;
  /** Dots in the loading ring, 3 to 10. */
  dots?: number;
  /** Corner radius of the card in px. */
  corner?: number;
  height?: number;
  className?: string;
};

const HOLD_AT = 56;
const MAX_PULL = 130;
const SLOP = 6;

function Dot({ cx, cy, index, dots, progress, spinning }: { cx: number; cy: number; index: number; dots: number; progress: MotionValue<number>; spinning: boolean }) {
  // Each dot lights in turn as the pull grows; spinning, they fade around the ring like a wheel.
  const lit = useTransform(progress, (p) => (p * dots > index + 0.5 ? 1 : 0.2));
  const grow = useTransform(progress, (p) => (p * dots > index + 0.5 ? 1.15 : 0.8));
  return <motion.circle cx={cx} cy={cy} r={1.9} fill="currentColor" style={{ opacity: spinning ? 0.2 + (0.8 * (index + 1)) / dots : lit, scale: spinning ? 1 : grow }} />;
}

function DotRing({ dots, progress, spinning, armed, reduce }: { dots: number; progress: MotionValue<number>; spinning: boolean; armed: boolean; reduce: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      className={cn("size-5 transition-colors", armed || spinning ? "text-primary" : "text-muted-foreground")}
      animate={spinning && !reduce ? { rotate: 360 } : { rotate: 0 }}
      transition={spinning && !reduce ? { repeat: Infinity, ease: "linear", duration: 0.9 } : { duration: 0.2 }}
    >
      {Array.from({ length: dots }, (_, i) => {
        const angle = (i / dots) * Math.PI * 2 - Math.PI / 2;
        return <Dot key={i} cx={12 + Math.cos(angle) * 8} cy={12 + Math.sin(angle) * 8} index={i} dots={dots} progress={progress} spinning={spinning} />;
      })}
    </motion.svg>
  );
}

export function Pull({ onRefresh, children, threshold = 72, dots = 8, corner = 22, height = 260, className }: PullProps) {
  const reduce = useReducedMotion() ?? false;
  const ringDots = Math.max(3, Math.min(10, Math.round(dots)));
  const scroller = useRef<HTMLDivElement>(null);
  const pull = useMotionValue(0);
  const [phase, setPhase] = useState<"idle" | "pulling" | "armed" | "refreshing" | "done">("idle");
  const progress = useTransform(pull, [0, threshold], [0, 1], { clamp: true });
  const stretch = useTransform(pull, [0, MAX_PULL], [1, 1.04]);
  const indicatorY = useTransform(pull, (p) => p / 2 - 20);
  const indicatorOpacity = useTransform(pull, [6, 36], [0, 1]);
  const indicatorScale = useTransform(pull, [6, threshold], [0.6, 1], { clamp: true });

  const live = useRef({ onRefresh, threshold, phase });
  live.current = { onRefresh, threshold, phase };
  const gesture = useRef<{ y: number; pulling: boolean; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const doneTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(doneTimer.current), []);

  const springTo = (to: number) => animate(pull, to, { type: "spring", stiffness: 420, damping: 34 });

  // The same three steps serve touch (via touch events, so we can stop the
  // native scroll) and mouse/pen (via pointer events).
  const start = (y: number) => {
    const el = scroller.current;
    const busy = live.current.phase === "refreshing" || live.current.phase === "done";
    if (!el || busy || el.scrollTop > 0) return false;
    gesture.current = { y, pulling: false, moved: false };
    suppressClick.current = false;
    return true;
  };
  const move = (y: number) => {
    const g = gesture.current;
    if (!g) return false;
    const dy = y - g.y;
    if (!g.pulling) {
      if (dy < -2) gesture.current = null; // scrolling up the list instead
      if (dy < SLOP) return false;
      g.pulling = true;
      pull.stop();
    }
    g.moved = true;
    const resisted = MAX_PULL * (1 - Math.exp(-Math.max(0, dy) / 170));
    pull.set(resisted);
    setPhase(resisted >= live.current.threshold ? "armed" : "pulling");
    return true;
  };
  const end = async () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g?.pulling) return;
    suppressClick.current = g.moved;
    if (pull.get() < live.current.threshold) {
      setPhase("idle");
      springTo(0);
      return;
    }
    setPhase("refreshing");
    springTo(HOLD_AT);
    try {
      await live.current.onRefresh?.();
    } finally {
      setPhase("done");
      doneTimer.current = window.setTimeout(() => {
        setPhase("idle");
        springTo(0);
      }, 450);
    }
  };

  // Touch: listen natively so touchmove can be cancelled while pulling.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 1) start(e.touches[0].clientY);
    };
    const onMove = (e: TouchEvent) => {
      if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault();
    };
    const onEnd = () => void end();
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
    // The handlers read everything live through refs and motion values.
  }, []);

  const spinning = phase === "refreshing";
  const armed = phase === "armed";
  const status = phase === "refreshing" ? "Refreshing…" : phase === "done" ? "Up to date" : armed ? "Release to refresh" : phase === "pulling" ? "Pull to refresh" : "";

  return (
    <motion.div
      style={{ borderRadius: corner, height, scaleY: stretch, transformOrigin: "top" }}
      className={cn("relative w-full overflow-hidden border bg-card shadow-raised", className)}
    >
      <motion.div
        style={{ y: indicatorY, opacity: indicatorOpacity, scale: indicatorScale }}
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center pt-1"
      >
        <span className="flex size-10 items-center justify-center rounded-full border bg-card shadow-raised">
          {phase === "done" ? (
            <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", bounce: 0.5, visualDuration: 0.3 }} className="text-success">
              <Check className="size-5" strokeWidth={2.5} />
            </motion.span>
          ) : (
            <DotRing dots={ringDots} progress={progress} spinning={spinning} armed={armed} reduce={reduce} />
          )}
        </span>
      </motion.div>
      <span className="sr-only" role="status" aria-live="polite">{status}</span>
      <div
        ref={scroller}
        onPointerDown={(e) => {
          if (e.pointerType === "touch" || e.button !== 0) return;
          start(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "touch") return;
          if (!(e.buttons & 1)) {
            gesture.current = null;
            return;
          }
          // Capture only once a pull starts, so plain clicks still reach the rows.
          if (move(e.clientY) && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== "touch") void end();
        }}
        onPointerCancel={(e) => {
          if (e.pointerType !== "touch") void end();
        }}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        className={cn("size-full overflow-y-auto overscroll-contain", phase !== "idle" && "select-none")}
      >
        <motion.div style={{ y: pull }}>{children}</motion.div>
      </div>
    </motion.div>
  );
}
