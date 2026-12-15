// Heat word: a word that warms up under the pointer. Letters near it heat
// gradually, gaining weight, shifting from the text colour through warning
// amber to destructive red and starting to glow and shimmer; when the
// pointer moves on they cool back down at their own pace. Focusing the word
// (it is a focusable element labelled with the text) heats every letter.
// Colour and weight come from theme tokens and Inter's variable weight axis.
// With reduced motion the colour and weight still change but the shimmer is
// switched off.

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type HeatWordProps = {
  text?: string;
  /** Reach of the heat around the pointer, in px. */
  radius?: number;
  /** How fast letters heat up, 0–100. */
  heat?: number;
  /** How fast letters cool down, 0–100. */
  cooling?: number;
  className?: string;
};

export function HeatWord({ text = "Overheated", radius = 110, heat = 55, cooling = 35, className }: HeatWordProps) {
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const focused = useRef(false);
  const wake = useRef<() => void>(() => {});
  const reduce = useReducedMotion();

  useEffect(() => {
    const temps = letters.current.map(() => 0);
    let raf = 0;
    let running = false;
    let last = 0;

    const paint = (el: HTMLSpanElement, h: number, i: number, t: number) => {
      const color =
        h < 0.5
          ? `color-mix(in oklch, var(--warning) ${Math.round(h * 200)}%, var(--foreground))`
          : `color-mix(in oklch, var(--destructive) ${Math.round((h - 0.5) * 200)}%, var(--warning))`;
      el.style.color = color;
      el.style.fontWeight = String(Math.round(350 + h * 550));
      el.style.textShadow = h > 0.02 ? `0 0 ${(h * 18).toFixed(1)}px color-mix(in oklch, var(--destructive) ${Math.round(h * 65)}%, transparent)` : "none";
      const shimmer = reduce ? 0 : Math.sin(t / 45 + i * 1.7) * h * h * 1.6;
      el.style.transform = `translateY(${shimmer.toFixed(2)}px) scale(${(1 + h * 0.06).toFixed(3)})`;
    };

    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - (last || t)) / 1000);
      last = t;
      const p = pointer.current;
      let warm = false;
      letters.current.forEach((el, i) => {
        if (!el) return;
        let f = focused.current ? 1 : 0;
        if (p) {
          const r = el.getBoundingClientRect();
          const d = Math.hypot(p.x - (r.left + r.width / 2), p.y - (r.top + r.height / 2));
          f = Math.max(f, d < radius ? 1 - d / radius : 0);
        }
        const up = f * (0.4 + (heat / 100) * 3);
        const down = (0.08 + (cooling / 100) * 1.4) * (1 - f);
        temps[i] = Math.max(0, Math.min(1, temps[i] + (up - down) * dt));
        paint(el, temps[i], i, t);
        if (temps[i] > 0.001 || f > 0) warm = true;
      });
      if (warm) raf = requestAnimationFrame(tick);
      else {
        running = false;
        last = 0;
      }
    };
    wake.current = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };
    return () => {
      cancelAnimationFrame(raf);
      wake.current = () => {};
    };
  }, [text, radius, heat, cooling, reduce]);

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={text}
      onPointerMove={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY };
        wake.current();
      }}
      onPointerLeave={() => (pointer.current = null)}
      onFocus={() => {
        focused.current = true;
        wake.current();
      }}
      onBlur={() => (focused.current = false)}
      className={cn("inline-block cursor-default rounded-xl px-6 py-5 text-[2.75rem] tracking-tight outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
      style={{ fontWeight: 350 }}
    >
      {text.split("").map((c, i) => (
        <span
          key={`${text}-${i}`}
          aria-hidden
          ref={(el) => {
            letters.current[i] = el;
          }}
          className="inline-block whitespace-pre will-change-transform"
        >
          {c}
        </span>
      ))}
    </span>
  );
}
