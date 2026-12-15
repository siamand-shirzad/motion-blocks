// Magnetic dots: an even grid of dots that bends around the pointer like a
// field of iron filings. Dots inside the radius lean toward the pointer (or
// away from it), swell and take on the primary colour, then spring back with
// a little overshoot when it moves on. Drawn on a canvas sized at the
// screen's pixel density, coloured from the theme's CSS variables (read again
// when the theme class changes). The loop sleeps once every dot is at rest
// and pauses while off screen; with reduced motion the dots jump straight to
// their positions with no springing. Decorative (role="img" with a label).

import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

export type MagneticDotsMode = "attract" | "repel";

export type MagneticDotsProps = {
  /** Distance between dots, in px. */
  spacing?: number;
  /** How far dots move, 0–100. */
  strength?: number;
  /** Reach of the pointer, in px. */
  radius?: number;
  mode?: MagneticDotsMode;
  className?: string;
};

export function MagneticDots({ spacing = 18, strength = 55, radius = 110, mode = "attract", className }: MagneticDotsProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let ox = 0;
    let oy = 0;
    // Per dot: offset x/y, velocity x/y, glow.
    let state = new Float32Array(0);
    let colors = { dot: "", hot: "" };
    const readColors = () => {
      const s = getComputedStyle(el);
      colors = { dot: s.getPropertyValue("--muted-foreground").trim(), hot: s.getPropertyValue("--primary").trim() };
    };
    const resize = () => {
      const r = el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.max(1, Math.floor(w / spacing));
      rows = Math.max(1, Math.floor(h / spacing));
      // Centre the grid in the box.
      ox = (w - (cols - 1) * spacing) / 2;
      oy = (h - (rows - 1) * spacing) / 2;
      state = new Float32Array(cols * rows * 5);
    };

    let pointer: { x: number; y: number } | null = null;
    const target = (cx: number, cy: number) => {
      if (!pointer) return [0, 0, 0] as const;
      const dx = pointer.x - cx;
      const dy = pointer.y - cy;
      const d = Math.hypot(dx, dy);
      if (d >= radius) return [0, 0, 0] as const;
      const f = 1 - d / radius;
      const ease = f * f * (3 - 2 * f);
      const pull = (strength / 100) * 0.45 * ease * (mode === "attract" ? 1 : -1);
      return [dx * pull, dy * pull, ease] as const;
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const base = Math.max(1, spacing * 0.075);
      // Calm dots first in one path, then the glowing ones on top.
      ctx.fillStyle = colors.dot;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const k = (j * cols + i) * 5;
          if (state[k + 4] > 0.04) continue;
          const x = ox + i * spacing + state[k];
          const y = oy + j * spacing + state[k + 1];
          ctx.moveTo(x + base, y);
          ctx.arc(x, y, base, 0, Math.PI * 2);
        }
      ctx.fill();
      ctx.fillStyle = colors.hot;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const k = (j * cols + i) * 5;
          const g = state[k + 4];
          if (g <= 0.04) continue;
          ctx.globalAlpha = 0.45 + g * 0.55;
          ctx.beginPath();
          ctx.arc(ox + i * spacing + state[k], oy + j * spacing + state[k + 1], base * (1 + g * 1.6), 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.globalAlpha = 1;
    };

    // Spring every dot toward its target; returns whether anything still moves.
    const step = (dt: number) => {
      let moving = false;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const k = (j * cols + i) * 5;
          const [tx, ty, tg] = target(ox + i * spacing, oy + j * spacing);
          if (reduce) {
            state[k] = tx;
            state[k + 1] = ty;
            state[k + 4] = tg;
            continue;
          }
          state[k + 2] += ((tx - state[k]) * 220 - state[k + 2] * 14) * dt;
          state[k + 3] += ((ty - state[k + 1]) * 220 - state[k + 3] * 14) * dt;
          state[k] += state[k + 2] * dt;
          state[k + 1] += state[k + 3] * dt;
          state[k + 4] += (tg - state[k + 4]) * Math.min(1, dt * 12);
          if (Math.abs(state[k] - tx) + Math.abs(state[k + 1] - ty) + Math.abs(state[k + 2]) + Math.abs(state[k + 3]) > 0.02 || Math.abs(state[k + 4] - tg) > 0.01) moving = true;
        }
      return moving;
    };

    let raf = 0;
    let visible = false;
    let prev = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.033, (t - (prev || t)) / 1000);
      prev = t;
      const moving = step(dt);
      draw();
      raf = moving || pointer ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (reduce) {
        step(0);
        draw();
        return;
      }
      if (!visible || raf) return;
      prev = 0;
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
      wake();
    };
    const onLeave = () => {
      pointer = null;
      wake();
    };

    readColors();
    resize();
    draw();
    const ro = new ResizeObserver(() => {
      resize();
      draw();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(el);
    const mo = new MutationObserver(() => {
      readColors();
      draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [spacing, strength, radius, mode]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="A grid of dots that bends toward the pointer"
      className={cn("block h-56 w-full touch-pan-y rounded-2xl border bg-card shadow-card", className)}
    />
  );
}
