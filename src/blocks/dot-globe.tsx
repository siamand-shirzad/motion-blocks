// Dot globe: a sphere made of evenly spread dots (a Fibonacci lattice) that
// turns slowly on its own. Grab it and spin it; let go with a flick and it
// coasts, then settles back to its idle spin. A soft scan band sweeps from
// pole to pole, lighting the dots it passes. Dots on the far side stay faint
// so the ball reads as solid. The globe is a focusable slider: Left/Right
// turn it, Up/Down tilt it. Colours come from the theme's CSS variables
// (re-read when the theme class changes); the canvas sizes itself to its box
// at the screen's pixel density, pauses off screen, and with reduced motion
// shows a still frame that still follows drags and keys. Rotation does not
// mirror in RTL: a globe turns the way your hand moves.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { cn } from "@/lib/cn";

export type DotGlobeProps = {
  /** Diameter in px. */
  size?: number;
  /** Number of dots on the sphere, 200–2000. */
  density?: number;
  /** Dot radius in px. */
  dotSize?: number;
  /** Idle spin, 0 (still) to 100. */
  spin?: number;
  /** Show the sweeping scan band. */
  scan?: boolean;
  label?: string;
  className?: string;
};

type Palette = { front: string; back: string; glow: string };

function readPalette(el: Element): Palette {
  const s = getComputedStyle(el);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return { front: v("--primary"), back: v("--muted-foreground"), glow: v("--chart-2") };
}

/** Evenly spaced points on a unit sphere. */
function lattice(n: number): Float32Array {
  const pts = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden;
    pts[i * 3] = Math.cos(a) * r;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = Math.sin(a) * r;
  }
  return pts;
}

const TAU = Math.PI * 2;
const MAX_PITCH = 0.7;

export function DotGlobe({ size = 220, density = 800, dotSize = 1.6, spin = 30, scan = true, label = "Globe", className }: DotGlobeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [, setTick] = useState(0); // re-render so aria-valuenow follows keys and drags
  const live = useRef({
    yaw: 0.6,
    pitch: -0.25,
    vel: 0,
    auto: 0,
    dots: lattice(Math.round(density)),
    dotSize,
    scan,
    drag: null as null | { id: number; x: number; y: number; t: number; vx: number },
    draw: () => {},
    wake: () => {},
  });
  const L = live.current;
  L.auto = (spin / 100) * 0.0012; // radians per ms
  L.dotSize = dotSize;
  L.scan = scan;

  useEffect(() => {
    live.current.dots = lattice(Math.max(200, Math.min(2000, Math.round(density))));
    live.current.draw();
  }, [density]);
  useEffect(() => {
    live.current.draw();
  }, [dotSize, scan]);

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
    let t = 0;

    const draw = () => {
      const s = live.current;
      const c = px / 2;
      const R = px * 0.44;
      ctx.clearRect(0, 0, px, px);

      // A faint disc so the sphere has a body even where dots are sparse.
      const body = ctx.createRadialGradient(c - R * 0.3, c - R * 0.35, R * 0.1, c, c, R);
      body.addColorStop(0, palette.front);
      body.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.fill();

      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
      const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      const band = Math.sin(t * 0.0006); // the scan band's height, -1..1, in globe space
      const pts = s.dots;
      for (let i = 0; i < pts.length; i += 3) {
        const x0 = pts[i], y0 = pts[i + 1], z0 = pts[i + 2];
        const x1 = x0 * cy - z0 * sy;
        const z1 = x0 * sy + z0 * cy;
        const y2 = y0 * cp - z1 * sp;
        const z2 = y0 * sp + z1 * cp;
        const X = c + x1 * R;
        const Y = c - y2 * R;
        const lit = s.scan ? Math.max(0, 1 - Math.abs(y0 - band) * 7) : 0;
        if (z2 < 0) {
          ctx.globalAlpha = 0.12 + (1 + z2) * 0.1;
          ctx.fillStyle = palette.back;
          ctx.beginPath();
          ctx.arc(X, Y, s.dotSize * 0.7, 0, TAU);
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.35 + z2 * 0.65;
          ctx.fillStyle = lit > 0.05 ? palette.glow : palette.front;
          ctx.beginPath();
          ctx.arc(X, Y, s.dotSize * (0.75 + z2 * 0.35 + lit * 0.6), 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      t += dt;
      const s = live.current;
      if (!s.drag) {
        s.yaw += s.vel * dt;
        // Ease any flick back toward the idle spin.
        s.vel += (s.auto - s.vel) * (1 - Math.exp(-dt * 0.0022));
      }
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

    live.current.draw = draw;
    live.current.vel = live.current.auto;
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
      live.current.draw = () => {};
    };
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    L.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0 };
    L.vel = 0;
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = L.drag;
    if (!d || d.id !== e.pointerId) return;
    const k = 2.4 / size; // a full drag across the globe turns it about 140°
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    L.yaw -= dx * k;
    L.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, L.pitch + dy * k));
    const dt = Math.max(1, e.timeStamp - d.t);
    d.vx = d.vx * 0.5 + ((-dx * k) / dt) * 0.5;
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = e.timeStamp;
    L.draw();
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = L.drag;
    if (!d || d.id !== e.pointerId) return;
    // Only a recent movement counts as a flick.
    L.vel = e.timeStamp - d.t < 80 ? Math.max(-0.02, Math.min(0.02, d.vx)) : 0;
    L.drag = null;
    setTick((n) => n + 1);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const turn: Record<string, [number, number]> = { ArrowLeft: [0.26, 0], ArrowRight: [-0.26, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14] };
    const step = turn[e.key];
    if (!step) return;
    e.preventDefault();
    L.yaw += step[0];
    L.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, L.pitch + step[1]));
    L.draw();
    setTick((n) => n + 1);
  };

  const facing = Math.round(((((-L.yaw * 180) / Math.PI) % 360) + 540) % 360 - 180);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={-180}
      aria-valuemax={180}
      aria-valuenow={facing}
      aria-valuetext="Arrow keys turn and tilt the globe"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      style={{ width: size, height: size }}
      className={cn("relative shrink-0 cursor-grab touch-none select-none rounded-full outline-none active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    >
      <canvas ref={canvas} className="size-full" aria-hidden />
    </div>
  );
}
