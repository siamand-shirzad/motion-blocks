// Gravity tags: a box of topic tags that tumble in, pile up on the floor and
// scatter when the pointer sweeps through them. A small rigid-box physics
// step runs each frame (gravity, walls, tag-on-tag collisions, a push away
// from the pointer) and writes transforms straight to the DOM. A "Drop
// again" button replays the fall from the keyboard, and the tags are a real
// list for screen readers. Physics pauses while off screen; with reduced
// motion the tags are settled before the first paint and stay still.

import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type GravityTagsProps = {
  tags?: string[];
  /** Pull of gravity, 0–100. */
  gravity?: number;
  /** How hard the pointer shoves tags, 0–100. */
  repel?: number;
  /** Bounciness of collisions, 0–100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const DEFAULT_TAGS = ["Motion", "Typography", "Design systems", "Accessibility", "RTL", "Springs", "Canvas", "Tailwind", "Prototyping", "Color", "Figma", "Micro-interactions"];

type Body = { x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number };

const POINTER_RADIUS = 70;

export function GravityTags({ tags = DEFAULT_TAGS, gravity = 50, repel = 55, bounce = 30, label = "Topics", className }: GravityTagsProps) {
  const box = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLLIElement | null)[]>([]);
  const [round, setRound] = useState(0);
  const pointer = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const settings = useRef({ gravity, repel, bounce });
  settings.current = { gravity, repel, bounce };
  const tagKey = tags.join("\u0000");

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = () => container.clientWidth;
    const H = () => container.clientHeight;

    // Spawn above the box, spread across its width, a little staggered.
    const bodies: Body[] = els.current.map((el, i) => {
      const w = el?.offsetWidth ?? 60;
      const h = el?.offsetHeight ?? 28;
      return { x: Math.random() * Math.max(1, W() - w), y: -h - i * 26 - Math.random() * 30, vx: (Math.random() - 0.5) * 2, vy: 0, w, h, rot: 0 };
    });

    const step = () => {
      const { gravity: g, repel: rp, bounce: b } = settings.current;
      const e = (b / 100) * 0.7;
      const width = W();
      const height = H();
      const p = pointer.current;
      for (const o of bodies) {
        o.vy += 0.08 + (g / 100) * 0.7;
        if (p) {
          const dx = o.x + o.w / 2 - p.x;
          const dy = o.y + o.h / 2 - p.y;
          const d = Math.hypot(dx, dy);
          if (d < POINTER_RADIUS + o.w / 2) {
            const f = (1 - d / (POINTER_RADIUS + o.w / 2)) * (rp / 100) * 2.4;
            o.vx += (dx / (d || 1)) * f + p.vx * 0.04 * (rp / 100);
            o.vy += (dy / (d || 1)) * f + p.vy * 0.04 * (rp / 100) - f * 0.5;
          }
        }
        o.vx *= 0.99;
        o.vy *= 0.995;
        o.x += o.vx;
        o.y += o.vy;
        // Walls and floor (the ceiling stays open so tags can fall in).
        if (o.x < 0) (o.x = 0), (o.vx = -o.vx * e);
        if (o.x + o.w > width) (o.x = width - o.w), (o.vx = -o.vx * e);
        if (o.y + o.h > height) {
          o.y = height - o.h;
          o.vy = -o.vy * e;
          o.vx *= 0.9;
        }
      }
      // A few relaxation passes of box-box separation along the shallower axis.
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i];
            const c = bodies[j];
            const dx = c.x + c.w / 2 - (a.x + a.w / 2);
            const dy = c.y + c.h / 2 - (a.y + a.h / 2);
            const ox = (a.w + c.w) / 2 - Math.abs(dx);
            const oy = (a.h + c.h) / 2 - Math.abs(dy);
            if (ox <= 0 || oy <= 0) continue;
            if (ox < oy) {
              const s = Math.sign(dx) || 1;
              a.x -= (ox / 2) * s;
              c.x += (ox / 2) * s;
              const rv = c.vx - a.vx;
              if (rv * s < 0) {
                const imp = (-(1 + e) * rv) / 2;
                a.vx -= imp;
                c.vx += imp;
              }
            } else {
              const s = Math.sign(dy) || 1;
              a.y -= (oy / 2) * s;
              c.y += (oy / 2) * s;
              const rv = c.vy - a.vy;
              if (rv * s < 0) {
                const imp = (-(1 + e) * rv) / 2;
                a.vy -= imp;
                c.vy += imp;
              }
              // Friction between stacked tags.
              const avg = (a.vx + c.vx) / 2;
              a.vx += (avg - a.vx) * 0.12;
              c.vx += (avg - c.vx) * 0.12;
            }
          }
        }
      }
      for (const o of bodies) o.rot += (Math.max(-12, Math.min(12, o.vx * 2.5)) - o.rot) * 0.15;
    };

    const render = () => {
      bodies.forEach((o, i) => {
        const el = els.current[i];
        if (el) el.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) rotate(${o.rot.toFixed(2)}deg)`;
      });
    };

    if (reduce) {
      for (let i = 0; i < 900; i++) step();
      for (const o of bodies) o.rot = 0;
      render();
      return;
    }

    let raf = 0;
    let visible = false;
    const tick = () => {
      step();
      render();
      if (pointer.current) pointer.current.vx = pointer.current.vy = 0;
      raf = requestAnimationFrame(tick);
    };
    render();
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    });
    io.observe(container);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [round, tagKey]);

  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <div
        ref={box}
        className="relative h-52 w-full touch-pan-y overflow-hidden rounded-2xl border bg-card shadow-card"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - r.left;
          const y = e.clientY - r.top;
          const prev = pointer.current;
          pointer.current = { x, y, vx: prev ? x - prev.x : 0, vy: prev ? y - prev.y : 0 };
        }}
        onPointerLeave={() => (pointer.current = null)}
      >
        <ul aria-label={label} className="m-0 list-none p-0">
          {tags.map((t, i) => (
            <li
              key={`${round}-${t}`}
              ref={(el) => {
                els.current[i] = el;
              }}
              className="absolute top-0 left-0 cursor-default rounded-full border bg-background px-3 py-1.5 text-sm font-medium whitespace-nowrap shadow-card select-none will-change-transform"
              style={{ transform: "translate(0px, -200px)", color: i % 4 === 0 ? "var(--primary)" : undefined }}
            >
              {t}
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        onClick={() => setRound((r) => r + 1)}
        className="inline-flex h-10 items-center gap-2 self-center rounded-full border bg-card px-4 text-sm font-medium shadow-card outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <RotateCcw className="size-4" />
        Drop again
      </button>
    </div>
  );
}
