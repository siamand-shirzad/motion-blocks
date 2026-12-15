// Morph shape: an SVG shape that melts from one form into another (circle,
// squircle, star, heart, blob, hexagon). Hover or focus a chip to preview its
// shape; press it to keep it. Every outline is resampled to the same number
// of points spaced evenly along its length, wound the same way and rotated
// to the best-matching start point, so the morph is a clean point-to-point
// glide on a spring instead of a scramble. Interrupting mid-morph starts the
// next one from wherever the shape is.
// The chips are a radio group (arrow keys move and preview); with reduced
// motion the shape swaps without the in-between frames. Shapes are symmetric
// enough that nothing needs mirroring in RTL.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type MorphShapeName = "circle" | "squircle" | "star" | "heart" | "blob" | "hexagon";

export type MorphShapeProps = {
  shapes?: MorphShapeName[];
  value?: MorphShapeName;
  defaultValue?: MorphShapeName;
  onChange?: (shape: MorphShapeName) => void;
  /** Points each outline is resampled to; more is smoother. */
  points?: number;
  /** How lively the shape lands, 0 (none) to 100. */
  bounce?: number;
  /** Rounds sharp corners (stroke in the fill colour), 0 to 24. */
  roundness?: number;
  size?: number;
  className?: string;
};

type Pt = [number, number];
const C = 100;

/** Raw outlines as polygons around (100, 100), in a 200 × 200 box. */
function outline(name: MorphShapeName): Pt[] {
  const ring = (n: number, r: (a: number) => number): Pt[] =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return [C + Math.cos(a) * r(a), C + Math.sin(a) * r(a)];
    });
  switch (name) {
    case "circle":
      return ring(96, () => 70);
    case "squircle":
      return ring(128, (a) => 72 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25));
    case "star":
      return ring(10, () => 0).map((_, i) => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 36 : 80;
        return [C + Math.cos(a) * r, C + 6 + Math.sin(a) * r] as Pt;
      });
    case "heart":
      return Array.from({ length: 128 }, (_, i) => {
        const t = (i / 128) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        return [C + x * 4.4, C - y * 4.4 - 6] as Pt;
      });
    case "blob":
      return ring(128, (a) => 64 + 9 * Math.sin(3 * a + 0.4) + 6 * Math.cos(5 * a + 1.2));
    case "hexagon":
      return ring(6, () => 0).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        return [C + Math.cos(a) * 76, C + Math.sin(a) * 76] as Pt;
      });
  }
}

/** Resample a closed polygon to n points evenly spaced along its perimeter, clockwise. */
function resample(poly: Pt[], n: number): Pt[] {
  // Signed area < 0 in screen space means counter-clockwise: flip it so every shape winds alike.
  let area = 0;
  poly.forEach(([x, y], i) => {
    const [x2, y2] = poly[(i + 1) % poly.length];
    area += x * y2 - x2 * y;
  });
  const p = area < 0 ? [...poly].reverse() : poly;
  const seg = p.map((a, i) => Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1]));
  const total = seg.reduce((s, v) => s + v, 0);
  const out: Pt[] = [];
  let i = 0;
  let walked = 0;
  for (let k = 0; k < n; k++) {
    const target = (k / n) * total;
    while (walked + seg[i] < target && i < p.length - 1) walked += seg[i++];
    const t = seg[i] ? (target - walked) / seg[i] : 0;
    const a = p[i];
    const b = p[(i + 1) % p.length];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Rotate b's start so its points sit as close as possible to a's. */
function align(a: Pt[], b: Pt[]): Pt[] {
  const n = a.length;
  let best = 0;
  let bestCost = Infinity;
  for (let k = 0; k < n; k++) {
    let cost = 0;
    for (let i = 0; i < n && cost < bestCost; i++) {
      const q = b[(i + k) % n];
      cost += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = k;
    }
  }
  return b.map((_, i) => b[(i + best) % n]);
}

const toPath = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`;
const mix = (a: Pt[], b: Pt[], t: number): Pt[] => a.map(([x, y], i) => [x + (b[i][0] - x) * t, y + (b[i][1] - y) * t]);

const LABELS: Record<MorphShapeName, string> = { circle: "Circle", squircle: "Squircle", star: "Star", heart: "Heart", blob: "Blob", hexagon: "Hexagon" };

export function MorphShape({
  shapes = ["circle", "squircle", "star", "heart", "blob", "hexagon"],
  value: controlled,
  defaultValue = "blob",
  onChange,
  points = 120,
  bounce = 30,
  roundness = 10,
  size = 160,
  className,
}: MorphShapeProps) {
  const [inner, setInner] = useState<MorphShapeName>(defaultValue);
  const selected = controlled ?? inner;
  const [preview, setPreview] = useState<MorphShapeName | null>(null);
  const target = preview ?? selected;
  const reduced = useReducedMotion();
  const gradient = useId();
  const path = useRef<SVGPathElement>(null);
  const chips = useRef<(HTMLButtonElement | null)[]>([]);

  const n = Math.max(12, Math.round(points));
  // Keyed by the list's contents so a fresh array literal each render does not restart the morph.
  const shapeKey = shapes.join(",");
  const sampled = useMemo(
    () => Object.fromEntries(shapeKey.split(",").map((s) => [s, resample(outline(s as MorphShapeName), n)])) as Record<MorphShapeName, Pt[]>,
    [shapeKey, n],
  );
  const chipPaths = useMemo(() => Object.fromEntries(shapeKey.split(",").map((s) => [s, toPath(resample(outline(s as MorphShapeName), 48))])) as Record<MorphShapeName, string>, [shapeKey]);
  // The path's d is written by the animation; React only sets the first frame.
  const firstD = useRef(toPath(sampled[target]));

  // from → to is the current morph; t runs 0 → 1 on a spring.
  const morph = useRef<{ from: Pt[]; to: Pt[] }>({ from: sampled[target], to: sampled[target] });
  const t = useMotionValue(1);
  const draw = (v: number) => path.current?.setAttribute("d", toPath(mix(morph.current.from, morph.current.to, v)));
  useMotionValueEvent(t, "change", draw);

  useEffect(() => {
    const m = morph.current;
    const here = m.from.length === n && m.to.length === n ? mix(m.from, m.to, t.get()) : sampled[target];
    morph.current = { from: here, to: align(here, sampled[target]) };
    if (reduced) {
      t.set(1);
      draw(1);
      return;
    }
    t.jump(0);
    const a = animate(t, 1, { type: "spring", stiffness: 170, damping: 22 - bounce * 0.14, restDelta: 0.0005 });
    return () => a.stop();
    // draw reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, sampled, n, reduced, bounce]);

  const choose = (s: MorphShapeName) => {
    setInner(s);
    onChange?.(s);
  };
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const dir = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = { ArrowRight: dir, ArrowDown: 1, ArrowLeft: -dir, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const j = (i + step + shapes.length) % shapes.length;
    choose(shapes[j]);
    chips.current[j]?.focus();
  };

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      <svg viewBox="0 0 200 200" width={size} height={size} role="img"
        aria-label={`${LABELS[target]} shape`}
        // Hovering the shape itself previews the next one in the list.
        onPointerEnter={() => setPreview(shapes[(shapes.indexOf(selected) + 1) % shapes.length])}
        onPointerLeave={() => setPreview(null)} className="overflow-visible drop-shadow-[0_12px_24px_color-mix(in_oklch,var(--primary)_30%,transparent)]">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: "var(--chart-1)" }} />
            <stop offset="55%" style={{ stopColor: "var(--chart-4)" }} />
            <stop offset="100%" style={{ stopColor: "var(--chart-3)" }} />
          </linearGradient>
        </defs>
        <path ref={path} d={firstD.current} fill={`url(#${gradient})`} stroke={`url(#${gradient})`} strokeWidth={roundness} strokeLinejoin="round" />
      </svg>
      <div role="radiogroup" aria-label="Shape" className="flex flex-wrap justify-center gap-1 rounded-2xl border bg-card p-1 shadow-card" onPointerLeave={() => setPreview(null)}>
        {shapes.map((s, i) => (
          <button
            key={s}
            ref={(el) => {
              chips.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected === s}
            aria-label={LABELS[s]}
            tabIndex={selected === s ? 0 : -1}
            onPointerEnter={() => setPreview(s)}
            onFocus={() => setPreview(s)}
            onBlur={() => setPreview(null)}
            onClick={() => choose(s)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "flex size-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              selected === s ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <svg viewBox="0 0 200 200" className="size-5" aria-hidden>
              <path d={chipPaths[s]} fill="currentColor" stroke="currentColor" strokeWidth={14} strokeLinejoin="round" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
