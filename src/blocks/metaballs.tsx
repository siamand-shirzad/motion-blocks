// Metaballs: soft blobs of colour that drift around a panel and melt into
// each other whenever they meet, held together by a gooey SVG filter (blur,
// then a sharp alpha threshold). One extra blob rides the pointer on a lazy
// spring, so hovering lets you pull the others apart and merge them again;
// it shrinks away when the pointer leaves. Positions are written straight to
// the SVG each frame. The loop pauses while off screen; with reduced motion
// the drifting blobs hold still but the pointer blob still follows.
// Decorative (role="img" with a label).

import { useEffect, useId, useRef } from "react";

import { cn } from "@/lib/cn";

export type MetaballsProps = {
  /** Number of drifting blobs. */
  count?: number;
  /** Base blob radius, in px. */
  size?: number;
  /** How readily blobs melt together, 0–100. */
  goo?: number;
  /** Drift speed, 0–100. */
  speed?: number;
  className?: string;
};

type Blob = { ax: number; ay: number; fx: number; fy: number; px: number; py: number; r: number };

export function Metaballs({ count = 5, size = 34, goo = 55, speed = 40, className }: MetaballsProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const circles = useRef<(SVGCircleElement | null)[]>([]);
  const cursor = useRef<SVGCircleElement>(null);
  const n = Math.max(1, Math.min(9, Math.round(count)));

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blobs: Blob[] = Array.from({ length: n }, (_, i) => ({
      ax: 0.22 + ((i * 37) % 20) / 100,
      ay: 0.2 + ((i * 53) % 18) / 100,
      fx: 0.6 + ((i * 29) % 10) / 12,
      fy: 0.5 + ((i * 17) % 10) / 11,
      px: i * 1.9,
      py: i * 2.7,
      r: size * (0.7 + ((i * 41) % 10) / 16),
    }));
    let w = el.clientWidth;
    let h = el.clientHeight;
    const target = { x: w / 2, y: h / 2, r: 0 };
    const follower = { x: w / 2, y: h / 2, r: 0 };

    const place = (t: number) => {
      const s = (0.15 + (speed / 100) * 0.9) * t * 0.001;
      blobs.forEach((b, i) => {
        const c = circles.current[i];
        if (!c) return;
        c.setAttribute("cx", (w / 2 + Math.sin(s * b.fx + b.px) * w * b.ax * 1.3).toFixed(1));
        c.setAttribute("cy", (h / 2 + Math.cos(s * b.fy + b.py) * h * b.ay * 1.4).toFixed(1));
        c.setAttribute("r", (b.r * (1 + 0.12 * Math.sin(s * 2 + i))).toFixed(1));
      });
      const k = cursor.current;
      if (k) {
        k.setAttribute("cx", follower.x.toFixed(1));
        k.setAttribute("cy", follower.y.toFixed(1));
        k.setAttribute("r", Math.max(0, follower.r).toFixed(1));
      }
    };

    let raf = 0;
    let visible = false;
    let prev = 0;
    let clock = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - (prev || t)) / 1000);
      prev = t;
      if (!reduce) clock += dt * 1000;
      const ease = reduce ? 1 : 1 - Math.exp(-dt * 7);
      follower.x += (target.x - follower.x) * ease;
      follower.y += (target.y - follower.y) * ease;
      follower.r += (target.r - follower.r) * (reduce ? 1 : 1 - Math.exp(-dt * 9));
      place(clock);
      const settled = Math.abs(target.x - follower.x) + Math.abs(target.y - follower.y) + Math.abs(target.r - follower.r) < 0.2;
      raf = visible && (!reduce || !settled) ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!visible || raf) return;
      prev = 0;
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      target.x = e.clientX - r.left;
      target.y = e.clientY - r.top;
      target.r = size * 1.1;
      if (follower.r < 1) (follower.x = target.x), (follower.y = target.y);
      wake();
    };
    const onLeave = () => {
      target.r = 0;
      wake();
    };

    place(0);
    const ro = new ResizeObserver(() => {
      w = el.clientWidth;
      h = el.clientHeight;
      place(clock);
    });
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(el);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [n, size, speed]);

  const blur = 6 + (goo / 100) * 12;
  return (
    <div className={cn("relative h-56 w-full overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <svg ref={svg} role="img" aria-label="Blobs of colour that drift and melt together around the pointer" className="block size-full touch-pan-y">
        <defs>
          <filter id={`goo-${uid}`} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="soft" />
            <feColorMatrix in="soft" mode="matrix" values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${18 + goo / 4} -${8 + goo / 12}`} />
          </filter>
          <linearGradient id={`fill-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" />
            <stop offset="55%" stopColor="var(--chart-4)" />
            <stop offset="100%" stopColor="var(--chart-3)" />
          </linearGradient>
          <mask id={`mask-${uid}`}>
            <g filter={`url(#goo-${uid})`} fill="white">
              {Array.from({ length: n }, (_, i) => (
                <circle
                  key={i}
                  ref={(c) => {
                    circles.current[i] = c;
                  }}
                  cx="50%"
                  cy="50%"
                  r={size}
                />
              ))}
              <circle ref={cursor} cx="50%" cy="50%" r="0" />
            </g>
          </mask>
        </defs>
        {/* One gradient painted through the gooey mask keeps colour smooth across merged blobs. */}
        <rect width="100%" height="100%" fill={`url(#fill-${uid})`} mask={`url(#mask-${uid})`} />
      </svg>
    </div>
  );
}
