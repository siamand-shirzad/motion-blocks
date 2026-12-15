// AI loading state: a pixel-grid loader with a shimmering status label and an
// elapsed-time counter. Four modes draw a different animation on the same grid:
// Drive (a comet sweeping across), Dots (three beats pulsing in turn), Orbit
// (a light circling with a fading tail) and Surfer (a wave rolling along).
// Switch modes with the pill control underneath.
//
// The grid is painted by one requestAnimationFrame loop that writes straight to
// the cells (no React renders per frame). The loop pauses while offscreen or
// when the tab is hidden, and with prefers-reduced-motion it draws one still
// frame. The mode pills are a radiogroup (arrow keys move between them), the
// status text is a polite live region and the grid itself is decorative.

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type LoadingMode = "Drive" | "Dots" | "Orbit" | "Surfer";
export const LOADING_MODES: LoadingMode[] = ["Drive", "Dots", "Orbit", "Surfer"];

export type AiLoadingStateProps = {
  mode?: LoadingMode;
  defaultMode?: LoadingMode;
  onModeChange?: (mode: LoadingMode) => void;
  label?: string;
  /** Animation speed multiplier. */
  speed?: number;
  /** Pixel size in px. */
  cell?: number;
  /** Show the Drive / Dots / Orbit / Surfer switcher. */
  showSwitcher?: boolean;
  sound?: boolean;
  className?: string;
};

const COLS = 13;
const ROWS = 7;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Brightness 0..1 of one pixel for a mode at time t (seconds). */
function pixel(mode: LoadingMode, x: number, y: number, t: number): number {
  const cx = (COLS - 1) / 2;
  const cy = (ROWS - 1) / 2;
  switch (mode) {
    case "Drive": {
      // A comet with a tail travels left to right, wrapping around.
      const head = (t * 6) % (COLS + 6) - 3;
      const d = head - x;
      const tail = d >= 0 ? Math.exp(-d / 2.2) : Math.max(0, 1 + d / 0.8);
      const band = clamp01(1 - Math.abs(y - cy) / 3.2 + (d >= 0 && d < 0.8 ? 0.35 : 0));
      return clamp01(tail * band);
    }
    case "Dots": {
      let v = 0;
      for (let k = 0; k < 3; k++) {
        const px = cx + (k - 1) * 4;
        const pulse = Math.pow(Math.max(0, Math.sin(t * 4.2 - k * 1.1)), 2);
        const dist = Math.hypot(x - px, (y - cy) * 1.15);
        v = Math.max(v, clamp01(1.25 - dist / (0.8 + pulse * 1.6)) * (0.3 + 0.7 * pulse));
      }
      return v;
    }
    case "Orbit": {
      const a = t * 3.4;
      const rx = 5.2;
      const ry = 2.6;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const ring = clamp01(1 - Math.abs(Math.hypot(dx, dy) - 1) * 3.2);
      let diff = (a - Math.atan2(dy, dx)) % (Math.PI * 2);
      if (diff < 0) diff += Math.PI * 2;
      return clamp01(ring * (Math.exp(-diff / 1.5) + (diff > Math.PI * 2 - 0.25 ? 0.5 : 0)));
    }
    case "Surfer": {
      const wave = cy + Math.sin(x * 0.62 - t * 4.4) * 2.1 * (0.7 + 0.3 * Math.sin(t * 1.3 + x * 0.2));
      const near = clamp01(1 - Math.abs(y - wave) / 1.35);
      const foam = y > wave ? clamp01(0.28 - (y - wave) * 0.07) : 0; // soft water under the crest
      return clamp01(near + foam);
    }
  }
}

function formatElapsed(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function AiLoadingState({
  mode: controlled,
  defaultMode = "Drive",
  onModeChange,
  label = "Thinking",
  speed = 1,
  cell = 9,
  showSwitcher = true,
  sound = true,
  className,
}: AiLoadingStateProps) {
  const reduce = useReducedMotion();
  const [seconds, setSeconds] = useState(0);
  const [mode, setInner] = useState<LoadingMode>(controlled ?? defaultMode);
  // A changed `mode` prop (a control, say) restyles the loader; the pills still work in between.
  useEffect(() => {
    if (controlled) {
      setInner(controlled);
      setSeconds(0);
    }
  }, [controlled]);
  const root = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLSpanElement | null)[]>([]);
  const [visible, setVisible] = useState(true);

  const setMode = (m: LoadingMode) => {
    if (m === mode) return;
    if (sound) playSound("select");
    setInner(m);
    setSeconds(0);
    onModeChange?.(m);
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Elapsed seconds.
  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [visible]);

  // Paint loop.
  useEffect(() => {
    const paint = (t: number) => {
      for (let i = 0; i < COLS * ROWS; i++) {
        const el = cells.current[i];
        if (!el) continue;
        const v = pixel(mode, i % COLS, Math.floor(i / COLS), t);
        el.style.opacity = String(0.1 + v * 0.9);
        el.style.transform = `scale(${0.62 + v * 0.38})`;
      }
    };
    if (reduce || !visible) {
      paint(reduce ? 1.2 : 0);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      paint(((now - t0) / 1000) * speed);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, speed, reduce, visible]);

  const grid = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => i), []);

  const onKey = (e: React.KeyboardEvent) => {
    const dir = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = e.key === "ArrowRight" ? dir : e.key === "ArrowLeft" ? -dir : e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = LOADING_MODES[(LOADING_MODES.indexOf(mode) + step + LOADING_MODES.length) % LOADING_MODES.length];
    setMode(next);
    (e.currentTarget.querySelector(`[data-mode="${next}"]`) as HTMLElement | null)?.focus();
  };

  return (
    <div ref={root} className={cn("flex w-72 max-w-full flex-col items-center gap-4 rounded-3xl border bg-card p-5 shadow-card", className)}>
      <div
        aria-hidden
        dir="ltr"
        className="grid rounded-2xl border bg-muted/50 p-3"
        style={{ gridTemplateColumns: `repeat(${COLS}, ${cell}px)`, gap: Math.max(2, Math.round(cell * 0.3)) }}
      >
        {grid.map((i) => (
          <span
            key={i}
            ref={(el) => {
              cells.current[i] = el;
            }}
            className="block rounded-[2px] bg-primary will-change-transform"
            style={{ width: cell, height: cell, opacity: 0.1 }}
          />
        ))}
      </div>

      <div role="status" aria-live="polite" className="flex items-baseline gap-2 text-sm">
        <motion.span
          className="bg-clip-text font-medium text-transparent"
          style={{
            backgroundImage: "linear-gradient(100deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%)",
            backgroundSize: "250% 100%",
          }}
          initial={{ backgroundPositionX: "100%" }}
          animate={reduce ? { backgroundPositionX: "50%" } : { backgroundPositionX: ["100%", "-100%"] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
        >
          {label}…
        </motion.span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground" dir="ltr">
          {formatElapsed(seconds)}
        </span>
      </div>

      {showSwitcher && (
        <div role="radiogroup" aria-label="Loader style" onKeyDown={onKey} className="relative flex rounded-full border bg-muted/60 p-0.5">
          {LOADING_MODES.map((m) => {
            const on = m === mode;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                data-mode={m}
                tabIndex={on ? 0 : -1}
                onClick={() => setMode(m)}
                className={cn(
                  "relative min-h-10 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId="ai-loading-pill" className="absolute inset-0 rounded-full border bg-card shadow-card" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
                <span className="relative">{m}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
