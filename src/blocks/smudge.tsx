// Smudge: a wet-paint poster you can smear with the pointer. Each move drags
// a soft round patch of the painting along with it, like a fingertip through
// fresh gouache, and the poster slowly heals back to its original state
// after you stop. The painting is drawn from the theme's chart colours and
// text colour (repainted when the theme class changes) on a canvas sized at
// the screen's pixel density. A "Clean" button restores it from the
// keyboard. With reduced motion smears still follow the pointer but healing
// happens at once when it leaves, without the slow fade. Decorative canvas
// (role="img" with a label).

import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";

import { cn } from "@/lib/cn";

export type SmudgeProps = {
  text?: string;
  /** Brush diameter, in px. */
  brush?: number;
  /** How much paint each move drags, 0–100. */
  strength?: number;
  /** How fast the painting heals, 0 (never) to 100. */
  heal?: number;
  className?: string;
};

export function Smudge({ text = "Wet paint", brush = 56, strength = 70, heal = 30, className }: SmudgeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cleanTick, setCleanTick] = useState(0);
  const clean = useRef<() => void>(() => {});

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d", { willReadFrequently: false });
    if (!el || !ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const original = document.createElement("canvas");
    const octx = original.getContext("2d");
    const patch = document.createElement("canvas");
    const pctx = patch.getContext("2d");
    if (!octx || !pctx) return;
    let dpr = 1;
    let w = 0;
    let h = 0;

    // Paint the poster once into `original`; the visible canvas starts as a copy.
    const paint = () => {
      const s = getComputedStyle(el);
      const v = (n: string) => s.getPropertyValue(n).trim();
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      octx.fillStyle = v("--card");
      octx.fillRect(0, 0, w, h);
      const blobs: [number, number, number, string][] = [
        [0.15, 0.2, 0.7, v("--chart-1")],
        [0.85, 0.25, 0.6, v("--chart-4")],
        [0.7, 0.9, 0.7, v("--chart-2")],
        [0.2, 0.95, 0.55, v("--chart-3")],
      ];
      for (const [bx, by, br, c] of blobs) {
        const g = octx.createRadialGradient(bx * w, by * h, 0, bx * w, by * h, br * Math.max(w, h));
        g.addColorStop(0, c);
        g.addColorStop(1, "transparent");
        octx.globalAlpha = 0.85;
        octx.fillStyle = g;
        octx.fillRect(0, 0, w, h);
      }
      octx.globalAlpha = 1;
      // Thin diagonal brush strokes give the smear something to drag.
      octx.strokeStyle = v("--card");
      octx.globalAlpha = 0.35;
      octx.lineWidth = 3;
      for (let x = -h; x < w; x += 14) {
        octx.beginPath();
        octx.moveTo(x, h);
        octx.lineTo(x + h * 0.6, 0);
        octx.stroke();
      }
      octx.globalAlpha = 1;
      const family = s.fontFamily || "sans-serif";
      const size = Math.min(h * 0.32, (w / Math.max(4, text.length)) * 1.7);
      octx.font = `800 ${size}px ${family}`;
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.fillStyle = v("--foreground");
      octx.fillText(text, w / 2, h / 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(original, 0, 0);
    };

    const resize = () => {
      const r = el.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      for (const c of [el, original]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      paint();
    };

    // Build a soft round brush tip from the canvas around (sx, sy) and lay it at (dx, dy).
    const smear = (sx: number, sy: number, dx: number, dy: number) => {
      const size = Math.round(brush * dpr);
      if (patch.width !== size) patch.width = patch.height = size;
      pctx.globalCompositeOperation = "source-over";
      pctx.clearRect(0, 0, size, size);
      pctx.drawImage(el, sx * dpr - size / 2, sy * dpr - size / 2, size, size, 0, 0, size, size);
      pctx.globalCompositeOperation = "destination-in";
      const g = pctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, "black");
      g.addColorStop(0.55, "rgb(0 0 0 / 0.6)");
      g.addColorStop(1, "transparent");
      pctx.fillStyle = g;
      pctx.fillRect(0, 0, size, size);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 0.25 + (strength / 100) * 0.7;
      ctx.drawImage(patch, dx * dpr - size / 2, dy * dpr - size / 2);
      ctx.globalAlpha = 1;
    };

    let dirty = 0; // seconds of healing left to run
    let raf = 0;
    let visible = true;
    let prev = 0;
    const healTick = (t: number) => {
      const dt = Math.min(0.05, (t - (prev || t)) / 1000);
      prev = t;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Math.min(1, dt * (0.15 + (heal / 100) * 3));
      ctx.drawImage(original, 0, 0);
      ctx.globalAlpha = 1;
      dirty -= dt;
      raf = dirty > 0 && visible ? requestAnimationFrame(healTick) : 0;
      if (dirty <= 0) ctx.drawImage(original, 0, 0);
    };
    const startHeal = () => {
      if (heal <= 0) return;
      dirty = 3 / (0.15 + (heal / 100) * 3) + 0.5;
      if (raf || !visible) return;
      prev = 0;
      raf = requestAnimationFrame(healTick);
    };
    const restore = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      dirty = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(original, 0, 0);
    };
    clean.current = restore;

    let last: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (last) {
        const dist = Math.hypot(p.x - last.x, p.y - last.y);
        const steps = Math.max(1, Math.ceil(dist / (brush * 0.12)));
        let px = last.x;
        let py = last.y;
        for (let s = 1; s <= steps; s++) {
          const nx = last.x + ((p.x - last.x) * s) / steps;
          const ny = last.y + ((p.y - last.y) * s) / steps;
          smear(px, py, nx, ny);
          px = nx;
          py = ny;
        }
        if (!reduce) startHeal();
      }
      last = p;
    };
    const onLeave = () => {
      last = null;
      if (reduce && heal > 0) restore();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && dirty > 0 && !raf) raf = requestAnimationFrame(healTick);
    });
    io.observe(el);
    const mo = new MutationObserver(paint);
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
      clean.current = () => {};
    };
  }, [text, brush, strength, heal]);

  useEffect(() => {
    if (cleanTick) clean.current();
  }, [cleanTick]);

  return (
    <div className={cn("relative w-full", className)}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`A painted poster reading “${text}” that smears under the pointer`}
        className="block h-52 w-full cursor-grab touch-none rounded-2xl border shadow-card"
      />
      <button
        type="button"
        onClick={() => setCleanTick((n) => n + 1)}
        className="absolute end-2 top-2 inline-flex h-10 items-center gap-1.5 rounded-full border bg-card/85 px-3 text-xs font-medium shadow-card outline-none backdrop-blur transition-colors hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Eraser className="size-3.5" />
        Clean
      </button>
    </div>
  );
}
