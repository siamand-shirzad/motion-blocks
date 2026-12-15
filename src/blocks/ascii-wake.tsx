// ASCII wake: a field of quietly drifting ASCII characters that churns up
// behind the pointer like a boat's wake. Cells the pointer passes over jump
// to denser glyphs in the primary colour and settle back to the calm ambient
// pattern as their energy decays. Drawn on a canvas sized to its box at the
// screen's pixel density; colours come from the theme's CSS variables (and
// are read again when the theme class changes). The loop pauses while the
// canvas is off screen, and reduced motion shows a still frame. The canvas is
// decorative (role="img" with a label).

import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

export type AsciiWakeCharset = "classic" | "blocks" | "binary";

export type AsciiWakeProps = {
  /** Font size of one character cell, in px. */
  cell?: number;
  /** Reach of the wake around the pointer, in px. */
  radius?: number;
  /** How quickly the wake settles, 0–100. */
  decay?: number;
  /** Glyph ramp, from calm to churned. */
  charset?: AsciiWakeCharset;
  className?: string;
};

const RAMPS: Record<AsciiWakeCharset, string> = {
  classic: " .·:-=+*#%@",
  blocks: " ·░░▒▒▓▓██",
  binary: " ..0011001",
};

export function AsciiWake({ cell = 13, radius = 46, decay = 45, charset = "classic", className }: AsciiWakeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ramp = RAMPS[charset];

    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    const cw = cell * 0.62;
    const ch = cell * 1.25;
    let energy = new Float32Array(0);
    let colors = { calm: "", hot: "" };
    const readColors = () => {
      const s = getComputedStyle(el);
      colors = { calm: s.getPropertyValue("--muted-foreground").trim(), hot: s.getPropertyValue("--primary").trim() };
    };

    const resize = () => {
      const r = el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / cw);
      rows = Math.ceil(h / ch);
      energy = new Float32Array(cols * rows);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = `500 ${cell}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textBaseline = "top";
      const last = ramp.length - 1;
      // Two passes, one per colour, so fillStyle changes only twice per frame.
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass === 0 ? colors.calm : colors.hot;
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const e = energy[y * cols + x];
            const hot = e > 0.12;
            if ((pass === 1) !== hot) continue;
            // Slow interfering waves make the calm pattern breathe.
            const calm = 0.5 + 0.5 * Math.sin(x * 0.32 + t * 0.0007) * Math.cos(y * 0.45 - t * 0.0005 + x * 0.05);
            const v = hot ? 0.3 + e * 0.7 : calm * 0.32;
            const g = ramp[Math.min(last, Math.round(v * last))];
            if (g === " ") continue;
            ctx.globalAlpha = hot ? 0.45 + e * 0.55 : 0.25 + calm * 0.35;
            ctx.fillText(g, x * cw, y * ch);
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    // Stamp energy along the pointer path so fast moves leave no gaps.
    let lastPoint: { x: number; y: number } | null = null;
    const stamp = (px: number, py: number) => {
      const rc = radius / Math.min(cw, ch);
      const cx = px / cw;
      const cy = py / ch;
      for (let y = Math.max(0, Math.floor(cy - rc)); y <= Math.min(rows - 1, Math.ceil(cy + rc)); y++) {
        for (let x = Math.max(0, Math.floor(cx - rc)); x <= Math.min(cols - 1, Math.ceil(cx + rc)); x++) {
          const d = Math.hypot((x - cx) * cw, (y - cy) * ch) / radius;
          if (d >= 1) continue;
          const i = y * cols + x;
          energy[i] = Math.min(1, energy[i] + (1 - d) * (1 - d) * 0.35);
        }
      }
    };
    const onMove = (e: PointerEvent) => {
      if (reduce) return;
      const r = el.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      const from = lastPoint ?? p;
      const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (radius * 0.35)));
      for (let s = 1; s <= steps; s++) stamp(from.x + ((p.x - from.x) * s) / steps, from.y + ((p.y - from.y) * s) / steps);
      lastPoint = p;
    };
    const onLeave = () => (lastPoint = null);

    let raf = 0;
    let visible = false;
    let prev = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - (prev || t)) / 1000);
      prev = t;
      const k = Math.exp(-dt * (0.6 + (decay / 100) * 5));
      for (let i = 0; i < energy.length; i++) energy[i] *= k;
      draw(t);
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

    readColors();
    resize();
    draw(0);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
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
      if (reduce) draw(0);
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
  }, [cell, radius, decay, charset]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="A field of ASCII characters that churns behind the pointer"
      dir="ltr"
      className={cn("block h-56 w-full touch-pan-y rounded-2xl border bg-card shadow-card", className)}
    />
  );
}
