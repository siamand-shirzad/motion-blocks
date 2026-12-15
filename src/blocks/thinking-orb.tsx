// Thinking orb: a soft, living sphere for a voice or AI assistant. Coloured
// light drifts slowly inside a glass ball; hover or focus it and the orb
// wakes, swirling faster and glowing brighter, then calms again when the
// pointer leaves. Press it to keep it awake (listening). It is a real
// <button> with aria-pressed. The canvas reads the theme's chart colours from
// CSS variables (and again when the theme class changes), sizes itself to its
// box at the screen's pixel density, pauses while off screen, and shows a
// still frame when reduced motion is preferred.

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type ThinkingOrbProps = {
  /** Diameter in px. */
  size?: number;
  /** Base drift speed, 0.2–3. */
  speed?: number;
  /** How much hovering wakes the orb, 0–100. */
  energy?: number;
  /** Controlled pressed (listening) state. */
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  label?: string;
  className?: string;
};

type Palette = { base: string; blobs: string[]; light: string; shade: string };

function readPalette(el: Element): Palette {
  const s = getComputedStyle(el);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return {
    base: v("--primary"),
    blobs: [v("--chart-2"), v("--chart-4"), v("--chart-1"), v("--chart-3")],
    light: v("--primary-foreground"),
    shade: v("--foreground"),
  };
}

export function ThinkingOrb({ size = 128, speed = 1, energy = 70, pressed: controlled, onPressedChange, label = "Talk to the assistant", className }: ThinkingOrbProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [inner, setInner] = useState(false);
  const pressed = controlled ?? inner;
  const [hover, setHover] = useState(false);

  // Values the animation loop reads without restarting.
  const live = useRef({ target: 0, speed, redraw: () => {} });
  live.current.speed = Math.min(3, Math.max(0.2, speed));
  live.current.target = pressed ? 1 : hover ? energy / 100 : 0;

  useEffect(() => {
    live.current.redraw();
  }, [hover, pressed, energy]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let palette = readPalette(el);
    let px = 0;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let t = 3.2; // start mid-swirl so the first frame already looks alive
    let e = live.current.target;

    const blob = (x: number, y: number, r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, px, px);
    };

    const draw = () => {
      const c = px / 2;
      const R = px * 0.34 * (1 + e * 0.06 + Math.sin(t * 1.7) * 0.015);
      ctx.clearRect(0, 0, px, px);
      ctx.globalCompositeOperation = "source-over";

      // Halo behind the ball.
      const halo = ctx.createRadialGradient(c, c, R * 0.7, c, c, R * 1.45);
      halo.addColorStop(0, palette.base);
      halo.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.25 + e * 0.35;
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, px, px);

      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 1;
      ctx.fillStyle = palette.base;
      ctx.fillRect(0, 0, px, px);

      // Drifting lights, each on its own orbit and tempo.
      ctx.globalCompositeOperation = "screen";
      palette.blobs.forEach((color, i) => {
        const dir = i % 2 ? -1 : 1;
        const a = t * (0.55 + i * 0.21) * dir + i * 1.9;
        const d = R * (0.32 + 0.2 * Math.sin(t * 0.8 + i * 1.3));
        blob(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.7 + 0.18 * Math.sin(t * 1.2 + i * 2.1) + e * 0.15), color, 0.75 + e * 0.2);
      });

      // Glass: a light from the top and a shade underneath.
      ctx.globalCompositeOperation = "source-over";
      blob(c - R * 0.35, c - R * 0.45, R * 0.75, palette.light, 0.35);
      const shade = ctx.createRadialGradient(c, c - R * 0.2, R * 0.6, c, c, R * 1.05);
      shade.addColorStop(0, "transparent");
      shade.addColorStop(1, palette.shade);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, px, px);
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      e += (live.current.target - e) * Math.min(1, dt * 3.5);
      t += dt * live.current.speed * (1 + e * 2.2);
      draw();
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf || !visible || reduce) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = el.clientWidth;
      el.width = Math.round(w * dpr);
      el.height = Math.round(w * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      px = w;
      draw();
    };

    // Still frame for reduced motion: jump straight to the target energy.
    live.current.redraw = () => {
      if (!reduce) return;
      e = live.current.target;
      draw();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(el);
    const mo = new MutationObserver(() => {
      palette = readPalette(el);
      draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

    resize();
    start();
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      live.current.redraw = () => {};
    };
  }, []);

  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={() => {
        setInner(!pressed);
        onPressedChange?.(!pressed);
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
      style={{ width: size, height: size }}
      className={cn("relative shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    >
      <canvas ref={canvas} className="size-full" aria-hidden />
    </motion.button>
  );
}
