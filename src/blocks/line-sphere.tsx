// Line sphere: a wireframe globe of latitude and longitude lines that turns
// slowly. Hover it and it leans toward the pointer like a ball on a gimbal,
// swelling a touch, while the lines under the pointer light up in a soft
// spotlight. Lines on the far side stay faint so the shape reads as 3D. It
// is decorative (role="img" with a label); keyboard focus on a parent is not
// needed. Colours come from the theme's CSS variables, the canvas sizes to
// its box at the screen's pixel density, pauses off screen, and with reduced
// motion shows a still frame that still leans on hover. The tilt follows
// the pointer itself, so it is the same in RTL.

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";

import { cn } from "@/lib/cn";

export type LineSphereProps = {
  /** Diameter in px. */
  size?: number;
  /** Number of meridians; parallels are about half as many. 4–24. */
  lines?: number;
  /** How far it leans toward the pointer, 0–100. */
  tilt?: number;
  /** Idle turning speed, 0–100. */
  speed?: number;
  /** Light up the lines under the pointer. */
  spotlight?: boolean;
  label?: string;
  className?: string;
};

type Palette = { front: string; back: string; glow: string };
function readPalette(el: Element): Palette {
  const s = getComputedStyle(el);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return { front: v("--primary"), back: v("--muted-foreground"), glow: v("--chart-4") };
}

const TAU = Math.PI * 2;
const SAMPLES = 72;

export function LineSphere({ size = 200, lines = 12, tilt = 60, speed = 25, spotlight = true, label = "Rotating wireframe sphere", className }: LineSphereProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({
    lines,
    tilt,
    speed,
    spotlight,
    pointer: { x: 0, y: 0, over: false },
    draw: () => {},
  });
  const L = live.current;
  L.lines = Math.max(4, Math.min(24, Math.round(lines)));
  L.tilt = tilt / 100;
  L.speed = speed / 100;
  L.spotlight = spotlight;

  useEffect(() => {
    live.current.draw();
  }, [lines, tilt, spotlight]);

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
    let spin = 0.4;
    // Eased state: lean (yaw/pitch offsets), hover energy, spotlight position.
    const eased = { yaw: 0, pitch: -0.3, e: 0, sx: 0, sy: 0 };

    const targets = () => {
      const p = live.current.pointer;
      const k = live.current.tilt;
      return { yaw: p.over ? -p.x * k * 0.9 : 0, pitch: p.over ? -0.3 + p.y * k * 0.7 : -0.3, e: p.over ? 1 : 0 };
    };

    const draw = () => {
      const s = live.current;
      const c = px / 2;
      const R = px * 0.4 * (1 + eased.e * 0.05);
      const yaw = spin + eased.yaw;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(eased.pitch), sp = Math.sin(eased.pitch);
      // The spotlight's point on the front of the sphere, in view space.
      const lx = eased.sx, ly = eased.sy;
      const lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
      ctx.clearRect(0, 0, px, px);
      ctx.lineCap = "round";

      const stroke = (pt: (u: number) => [number, number, number]) => {
        let prev: [number, number, number] | null = null;
        for (let i = 0; i <= SAMPLES; i++) {
          const [x0, y0, z0] = pt(i / SAMPLES);
          const x1 = x0 * cy - z0 * sy;
          const z1 = x0 * sy + z0 * cy;
          const y2 = y0 * cp - z1 * sp;
          const z2 = y0 * sp + z1 * cp;
          const cur: [number, number, number] = [x1, y2, z2];
          if (prev) {
            const z = (prev[2] + z2) / 2;
            const near = s.spotlight && z > 0 ? Math.max(0, 1 - Math.hypot(x1 - lx, y2 + ly, z2 - lz) * 1.6) * eased.e : 0;
            ctx.globalAlpha = z < 0 ? 0.1 + (1 + z) * 0.08 : 0.3 + z * 0.55 + near * 0.3;
            ctx.strokeStyle = near > 0.15 ? palette.glow : z < 0 ? palette.back : palette.front;
            ctx.lineWidth = z < 0 ? 0.6 : 0.9 + z * 0.5 + near * 1.6;
            ctx.beginPath();
            ctx.moveTo(c + prev[0] * R, c - prev[1] * R);
            ctx.lineTo(c + x1 * R, c - y2 * R);
            ctx.stroke();
          }
          prev = cur;
        }
      };

      const meridians = s.lines;
      for (let m = 0; m < meridians; m++) {
        const lon = (m / meridians) * Math.PI;
        stroke((u) => {
          const a = u * TAU;
          return [Math.cos(a) * Math.sin(lon), Math.sin(a), Math.cos(a) * Math.cos(lon)];
        });
      }
      const parallels = Math.max(2, Math.round(meridians / 2));
      for (let p = 1; p < parallels + 1; p++) {
        const lat = -Math.PI / 2 + (p / (parallels + 1)) * Math.PI;
        const r = Math.cos(lat), y = Math.sin(lat);
        stroke((u) => [Math.sin(u * TAU) * r, y, Math.cos(u * TAU) * r]);
      }
      ctx.globalAlpha = 1;
    };

    const step = (dt: number) => {
      const t = targets();
      const k = 1 - Math.exp(-dt * 0.007); // spring-ish easing toward the lean
      eased.yaw += (t.yaw - eased.yaw) * k;
      eased.pitch += (t.pitch - eased.pitch) * k;
      eased.e += (t.e - eased.e) * k;
      const p = live.current.pointer;
      eased.sx += (p.x - eased.sx) * Math.min(1, k * 2);
      eased.sy += (p.y - eased.sy) * Math.min(1, k * 2);
    };

    const frame = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      spin += dt * 0.0009 * live.current.speed;
      step(dt);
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

    // With reduced motion each pointer move jumps straight to the target.
    live.current.draw = () => {
      if (reduce) step(10_000);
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
      live.current.draw = () => {};
    };
  }, []);

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const r = box.width * 0.4;
    // Pointer relative to the sphere, in sphere radii; clamped onto the disc.
    let x = (e.clientX - (box.left + box.width / 2)) / r;
    let y = (e.clientY - (box.top + box.height / 2)) / r;
    const d = Math.hypot(x, y);
    if (d > 1) {
      x /= d;
      y /= d;
    }
    L.pointer = { x, y, over: true };
    L.draw();
  };
  const onPointerLeave = () => {
    L.pointer = { ...L.pointer, over: false };
    L.draw();
  };

  return (
    <div
      role="img"
      aria-label={label}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={{ width: size, height: size }}
      className={cn("relative shrink-0 select-none rounded-full", className)}
    >
      <canvas ref={canvas} className="size-full" aria-hidden />
    </div>
  );
}
