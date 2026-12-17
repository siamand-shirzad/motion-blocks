// Morph playback: a round play button that grows into a now-playing bar.
// The same surface changes size and corner radius on one spring; the play
// glyph travels into the bar and becomes pause. A progress fill scales on
// the x axis (a transform, not a width animation) and stops where you paused.
// Folding the bar returns focus to the round button. Reduced motion skips
// the spring and holds the progress still.

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, type Transition } from "motion/react";
import { ChevronDown, Pause, Play } from "lucide-react";

import { cn } from "@/lib/cn";

export type MorphPlaybackProps = {
  title?: string;
  artist?: string;
  /** Length of the track, in seconds. */
  duration?: number;
  /** How lively the button grows into the bar, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

export function MorphPlayback({ title = "Glasshouse", artist = "North Line", duration = 18, bounce = 26, className }: MorphPlaybackProps) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const progress = useMotionValue(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: Math.max(16, 34 - bounce * 0.16) };

  useEffect(() => {
    if (!playing || reduced) return;
    const from = progress.get();
    const controls = animate(progress, 1, {
      duration: Math.max(0.15, (1 - from) * duration),
      ease: "linear",
      onComplete: () => setPlaying(false),
    });
    return () => controls.stop();
  }, [playing, duration, progress, reduced]);

  useEffect(() => {
    if (!open && returnFocus.current) {
      returnFocus.current = false;
      trigger.current?.focus();
    }
  }, [open]);

  const fold = () => {
    returnFocus.current = true;
    setPlaying(false);
    progress.set(0);
    setOpen(false);
  };
  const toggle = () => {
    if (progress.get() >= 1) progress.set(0);
    setPlaying((on) => !on);
  };

  return (
    <div className={cn("flex w-full max-w-sm flex-col items-center", className)}>
      <motion.div layout transition={spring} style={{ borderRadius: open ? 20 : 999 }} className="relative flex items-center overflow-hidden border bg-card shadow-raised">
        {open && (
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={reduced ? { duration: 0 } : { duration: 0.16 }} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 ps-2.5">
            <span aria-hidden className="flex size-11 shrink-0 items-end justify-center gap-0.5 overflow-hidden rounded-xl bg-primary/15 px-1.5 py-2">
              {[0.45, 0.8, 0.55, 1, 0.65].map((h, i) => (
                <motion.span
                  key={i}
                  className="w-0.5 rounded-full bg-primary"
                  style={{ height: "100%", originY: 1 }}
                  animate={playing && !reduced ? { scaleY: [h * 0.55, h, h * 0.7] } : { scaleY: h * 0.7 }}
                  transition={playing && !reduced ? { duration: 0.55, repeat: Infinity, delay: i * 0.06, ease: "easeInOut" } : { duration: 0.15 }}
                />
              ))}
            </span>
            <span className="min-w-0 w-36">
              <span className="block truncate text-sm font-semibold">{title}</span>
              <span className="block truncate text-xs text-muted-foreground">{artist}</span>
            </span>
          </motion.span>
        )}
        <motion.button
          ref={trigger}
          layout
          type="button"
          aria-pressed={open ? playing : undefined}
          aria-label={open ? (playing ? `Pause ${title}` : `Play ${title}`) : `Play ${title}`}
          onClick={() => {
            if (!open) {
              progress.set(0);
              setPlaying(true);
              setOpen(true);
              return;
            }
            toggle();
          }}
          transition={spring}
          className={cn("flex shrink-0 items-center justify-center bg-foreground text-background focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", open ? "me-1 size-9 rounded-full" : "size-14")}
        >
          {playing && open ? <Pause className="size-4" /> : <Play className={open ? "size-4" : "size-5"} />}
        </motion.button>
        {open && (
          <button type="button" aria-label="Close player" onClick={fold} className="me-1.5 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <ChevronDown className="size-4" />
          </button>
        )}
        {open && (
          <span aria-hidden className="pointer-events-none absolute inset-x-3 bottom-1.5 h-0.5 overflow-hidden rounded-full bg-muted">
            <motion.span className="block h-full rounded-full bg-primary origin-left rtl:origin-right" style={{ scaleX: progress }} />
          </span>
        )}
      </motion.div>
      <p role="status" className="sr-only">{open ? (playing ? `Playing ${title}` : `${title} paused`) : ""}</p>
    </div>
  );
}
