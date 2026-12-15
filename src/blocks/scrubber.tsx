// Scrubber: a video card you can skim. Move the pointer across the poster and
// the picture scrubs through the clip while a small preview frame with its
// timestamp rides along above the progress bar, springing after the cursor.
// Leave and it eases back to the poster frame. Frames snap to `frames` steps,
// like a real sprite sheet. The poster is a keyboard slider too: focus it and
// use the arrows. The scenes are drawn in SVG (a sunrise time-lapse). The
// timeline stays left-to-right in RTL.

import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useSpring } from "motion/react";

import { cn } from "@/lib/cn";

export type ScrubberProps = {
  title?: string;
  /** Clip length in seconds. */
  duration?: number;
  /** Number of distinct preview frames. */
  frames?: number;
  /** Show the floating preview frame. */
  preview?: boolean;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** One frame of the time-lapse: night sky to morning, the sun climbing over hills. */
function Scene({ t }: { t: number }) {
  const sunY = 70 - t * 52;
  const day = Math.min(1, t * 1.4);
  const sky = `color-mix(in oklch, var(--chart-1) ${Math.round(day * 70)}%, var(--foreground))`;
  const glow = `color-mix(in oklch, var(--chart-3) ${Math.max(0, Math.round((1 - Math.abs(t - 0.35) * 2) * 100))}%, transparent)`;
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="160" height="90" fill={sky} />
      <rect width="160" height="90" fill={`url(#glow-${Math.round(t * 100)})`} />
      <defs>
        <radialGradient id={`glow-${Math.round(t * 100)}`} cx="0.62" cy={sunY / 90} r="0.7">
          <stop offset="0" stopColor={glow} />
          <stop offset="1" stopColor="transparent" />
        </radialGradient>
      </defs>
      {t < 0.3 &&
        [12, 34, 58, 81, 104, 133, 148].map((x, i) => <circle key={x} cx={x} cy={8 + ((i * 13) % 24)} r={0.7} fill="var(--background)" opacity={1 - t / 0.3} />)}
      <circle cx="100" cy={sunY} r="9" fill="var(--chart-3)" />
      <path d="M0 64 Q30 48 62 60 T120 56 T160 58 V90 H0Z" fill={`color-mix(in oklch, var(--chart-2) ${Math.round(20 + day * 50)}%, var(--foreground))`} />
      <path d="M0 74 Q40 62 84 72 T160 68 V90 H0Z" fill={`color-mix(in oklch, var(--chart-2) ${Math.round(10 + day * 35)}%, var(--foreground))`} />
    </svg>
  );
}

export function Scrubber({ title = "Sunrise over Big Sur", duration = 94, frames = 24, preview = true, corner = 14, className }: ScrubberProps) {
  const [hover, setHover] = useState<number | null>(null); // 0..1
  const x = useSpring(0, { stiffness: 380, damping: 32 });
  const snap = (p: number) => Math.round(p * (frames - 1)) / Math.max(1, frames - 1);
  const shown = hover === null ? 0.42 : snap(hover);

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    setHover(p);
    // Keep the preview frame inside the card.
    x.set(Math.max(44, Math.min(r.width - 44, p * r.width)));
  };

  return (
    <div className={cn("flex w-72 flex-col gap-2", className)}>
      <div
        role="slider"
        tabIndex={0}
        dir="ltr"
        aria-label={`Skim ${title}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown * duration)}
        aria-valuetext={fmt(shown * duration)}
        onPointerEnter={move}
        onPointerMove={move}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          const cur = hover ?? 0;
          const step = 1 / Math.max(1, frames - 1);
          let next: number | null = null;
          if (e.key === "ArrowRight") next = Math.min(1, cur + step);
          else if (e.key === "ArrowLeft") next = Math.max(0, cur - step);
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = 1;
          else if (e.key === "Escape") return setHover(null);
          if (next === null) return;
          e.preventDefault();
          setHover(next);
          const w = e.currentTarget.clientWidth;
          x.set(Math.max(44, Math.min(w - 44, next * w)));
        }}
        className="group relative aspect-video w-full cursor-col-resize touch-pan-y overflow-hidden bg-muted shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ borderRadius: corner }}
      >
        <Scene t={shown} />

        <AnimatePresence>
          {hover === null && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute end-2 top-2 rounded-md bg-foreground/70 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-background"
            >
              {fmt(duration)}
            </motion.span>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {hover !== null && preview && (
            <motion.div
              className="pointer-events-none absolute bottom-4 left-0 flex -translate-x-1/2 flex-col items-center gap-1"
              style={{ x }}
              initial={{ opacity: 0, y: 8, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.85 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            >
              <div className="h-12 w-[5.25rem] overflow-hidden rounded-md border-2 border-background shadow-raised">
                <Scene t={snap(hover)} />
              </div>
              <span className="rounded bg-foreground/80 px-1 text-[10px] font-semibold tabular-nums text-background">{fmt(snap(hover) * duration)}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress bar along the bottom edge. */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-background/30 transition-[height] group-hover:h-1.5">
          <div className="h-full bg-primary" style={{ width: `${shown * 100}%` }} />
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className="truncate text-sm font-semibold">{title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">Time-lapse · 4K</span>
      </div>
    </div>
  );
}
