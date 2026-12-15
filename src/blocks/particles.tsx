// Particles: a slow constellation of drifting points joined by faint lines
// when they pass close to each other. The pointer is a star too: nearby
// points link to it and are either pushed away or gathered in, depending on
// `mode`. Drawn on a canvas sized at the screen's pixel density, coloured
// from the theme's CSS variables (read again when the theme class changes).
// The loop pauses while off screen; reduced motion shows a still frame.
// Decorative (role="img" with a label).

import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

export type ParticlesMode = "repel" | "attract";

export type ParticlesProps = {
  /** Number of points. */
  count?: number;
  /** Distance at which two points link, in px. */
  link?: number;
  /** What the pointer does to nearby points. */
  mode?: ParticlesMode;
  /** Drift speed, 0–100. */
  speed?: number;
  className?: string;
};

type P = { x: number; y: number; vx: number; vy: number; r: number };

const POINTER_REACH = 120;

export function Particles({ count = 70, link = 90, mode = "repel", speed = 35, className }: ParticlesProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let pts: P[] = [];
    let colors = { dot: "", line: "", hot: "" };
    const readColors = () => {
      const s = getComputedStyle(el);
      colors = { dot: s.getPropertyValue("--foreground").trim(), line: s.getPropertyValue("--muted-foreground").trim(), hot: s.getPropertyValue("--primary").trim() };
    };
    const base = () => 0.15 + (speed / 100) * 0.9;

    const resize = () => {
      const r = el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const first = w === 0;
      const sx = first ? 1 : r.width / w;
      const sy = first ? 1 : r.height / h;
      w = r.width;
      h = r.height;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (first) {
        pts = Array.from({ length: count }, () => {
          const a = Math.random() * Math.PI * 2;
          return { x: Math.random() * w, y: Math.random() * h, vx: Math.cos(a) * base(), vy: Math.sin(a) * base(), r: 1 + Math.random() * 1.4 };
        });
      } else for (const p of pts) (p.x *= sx), (p.y *= sy);
    };

    let pointer: { x: number; y: number } | null = null;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      ctx.strokeStyle = colors.line;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const dx = a.x - b.x;
          if (dx > link || dx < -link) continue;
          const d = Math.hypot(dx, a.y - b.y);
          if (d >= link) continue;
          ctx.globalAlpha = (1 - d / link) * 0.45;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      if (pointer) {
        ctx.strokeStyle = colors.hot;
        for (const p of pts) {
          const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
          if (d >= POINTER_REACH) continue;
          ctx.globalAlpha = (1 - d / POINTER_REACH) * 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }
      }
      for (const p of pts) {
        const near = pointer ? Math.max(0, 1 - Math.hypot(p.x - pointer.x, p.y - pointer.y) / POINTER_REACH) : 0;
        ctx.globalAlpha = 0.55 + near * 0.45;
        ctx.fillStyle = near > 0 ? colors.hot : colors.dot;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + near * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const step = (dt: number) => {
      const cruise = base();
      for (const p of pts) {
        if (pointer) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < POINTER_REACH) {
            const f = (1 - d / POINTER_REACH) * 0.35 * (mode === "repel" ? 1 : -0.6);
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }
        // Ease back toward cruising speed so pushes fade out.
        const v = Math.hypot(p.vx, p.vy) || 1;
        const k = 1 + (cruise / v - 1) * 0.02;
        p.vx *= k;
        p.vy *= k;
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;
        if (p.x < 0) (p.x = 0), (p.vx = Math.abs(p.vx));
        if (p.x > w) (p.x = w), (p.vx = -Math.abs(p.vx));
        if (p.y < 0) (p.y = 0), (p.vy = Math.abs(p.vy));
        if (p.y > h) (p.y = h), (p.vy = -Math.abs(p.vy));
      }
    };

    let raf = 0;
    let visible = false;
    let prev = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.033, (t - (prev || t)) / 1000);
      prev = t;
      step(dt);
      draw();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (reduce || !visible || raf) return;
      prev = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onLeave = () => (pointer = null);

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
      if (visible) start();
      else stop();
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
      stop();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [count, link, mode, speed]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="A drifting constellation of points that reacts to the pointer"
      className={cn("block h-56 w-full touch-pan-y rounded-2xl border bg-card shadow-card", className)}
    />
  );
}
