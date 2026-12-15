// Dot swarm: a scatter of dots idling in place that swarm the pointer when it
// enters, each one circling it on its own orbit like gnats around a lamp, and
// drift home when it leaves. Every dot steers toward a moving target with a
// little inertia, so the swarm stretches and lags behind fast moves. Drawn on
// a canvas sized at the screen's pixel density, coloured from the theme's
// chart variables (read again when the theme class changes). The loop pauses
// while off screen; reduced motion shows the dots at rest. Decorative
// (role="img" with a label).

import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

export type DotSwarmProps = {
  /** Number of dots. */
  count?: number;
  /** Orbit speed, 0–100. */
  speed?: number;
  /** Size of the swarm around the pointer, in px. */
  orbit?: number;
  className?: string;
};

type Dot = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; a: number; spin: number; r: number; size: number; tone: number; phase: number };

export function DotSwarm({ count = 140, speed = 50, orbit = 46, className }: DotSwarmProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dots: Dot[] = [];
    let tones: string[] = [];
    const readColors = () => {
      const s = getComputedStyle(el);
      tones = ["--chart-1", "--chart-2", "--chart-4", "--primary"].map((v) => s.getPropertyValue(v).trim());
    };

    const seed = () => {
      dots = Array.from({ length: count }, () => {
        const hx = 10 + Math.random() * (w - 20);
        const hy = 10 + Math.random() * (h - 20);
        return {
          hx,
          hy,
          x: hx,
          y: hy,
          vx: 0,
          vy: 0,
          a: Math.random() * Math.PI * 2,
          spin: (0.6 + Math.random() * 0.9) * (Math.random() < 0.15 ? -1 : 1),
          r: 0.25 + Math.random() * 0.75,
          size: 1.2 + Math.random() * 1.8,
          tone: Math.floor(Math.random() * 4),
          phase: Math.random() * Math.PI * 2,
        };
      });
    };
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
      if (first || dots.length !== count) seed();
      else for (const d of dots) (d.hx *= sx), (d.hy *= sy), (d.x *= sx), (d.y *= sy);
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let t = 0; t < tones.length; t++) {
        ctx.fillStyle = tones[t];
        ctx.beginPath();
        for (const d of dots) {
          if (d.tone !== t) continue;
          ctx.moveTo(d.x + d.size, d.y);
          ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        }
        ctx.globalAlpha = 0.85;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    let pointer: { x: number; y: number } | null = null;
    const step = (dt: number, t: number) => {
      const spinRate = 0.6 + (speed / 100) * 4.4;
      for (const d of dots) {
        let tx: number;
        let ty: number;
        let k: number;
        if (pointer) {
          d.a += d.spin * spinRate * dt;
          // Orbits wobble in and out so the swarm never looks like a ring.
          const rad = orbit * d.r * (0.8 + 0.25 * Math.sin(t * 0.002 + d.phase));
          tx = pointer.x + Math.cos(d.a) * rad;
          ty = pointer.y + Math.sin(d.a) * rad * 0.85;
          k = 9 + d.r * 6;
        } else {
          tx = d.hx + Math.cos(t * 0.0007 + d.phase) * 3;
          ty = d.hy + Math.sin(t * 0.0009 + d.phase) * 3;
          k = 3;
        }
        d.vx += (tx - d.x) * k * dt;
        d.vy += (ty - d.y) * k * dt;
        const damp = Math.exp(-dt * (pointer ? 4.5 : 3.2));
        d.vx *= damp;
        d.vy *= damp;
        d.x += d.vx * dt * 10;
        d.y += d.vy * dt * 10;
      }
    };

    let raf = 0;
    let visible = false;
    let prev = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.033, (t - (prev || t)) / 1000);
      prev = t;
      step(dt, t);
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
  }, [count, speed, orbit]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="Dots that swarm and circle the pointer"
      className={cn("block h-56 w-full touch-pan-y rounded-2xl border bg-card shadow-card", className)}
    />
  );
}
