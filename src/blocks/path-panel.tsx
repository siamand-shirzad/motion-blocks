// Path panel: a small editor for a motion path's timing curve (a CSS
// cubic-bezier). Drag the two handles to bend the curve; the dot below
// replays the motion with your curve on a loop, and the CSS value updates
// live, ready to paste. Pick a preset and the handles glide there. Handles
// are focusable buttons: arrow keys nudge them by 0.01 (Shift for 0.1),
// and each one names its coordinates. The curve is a chart, so it stays
// left-to-right in RTL. With reduced motion the preview dot stops looping
// and presets jump instead of gliding.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useReducedMotion, type AnimationPlaybackControls } from "motion/react";

import { cn } from "@/lib/cn";

export type Bezier = [number, number, number, number];

export type PathPanelProps = {
  value?: Bezier;
  defaultValue?: Bezier;
  onChange?: (value: Bezier) => void;
  presets?: { name: string; value: Bezier }[];
  /** Preview duration in seconds. */
  duration?: number;
  /** Round handles to this step while dragging (0 = free). */
  snap?: number;
  /** Show the background grid. */
  grid?: boolean;
  className?: string;
};

const DEFAULT_PRESETS: { name: string; value: Bezier }[] = [
  { name: "Ease out", value: [0.16, 1, 0.3, 1] },
  { name: "Overshoot", value: [0.34, 1.56, 0.64, 1] },
  { name: "Anticipate", value: [0.6, -0.4, 0.4, 1.4] },
];

// The plot shows y from -0.5 to 1.5 so overshoot fits; x is 0–1.
const BOX = 160;
const PAD = 16;
const Y_MIN = -0.5;
const Y_MAX = 1.5;
const toX = (x: number) => PAD + x * (BOX - PAD * 2);
const toY = (y: number) => PAD + ((Y_MAX - y) / (Y_MAX - Y_MIN)) * (BOX - PAD * 2);
const fmt = (n: number) => String(Math.round(n * 100) / 100);

export function PathPanel({ value: controlled, defaultValue = [0.34, 1.56, 0.64, 1], onChange, presets = DEFAULT_PRESETS, duration = 1.2, snap = 0.01, grid = true, className }: PathPanelProps) {
  const [inner, setInner] = useState<Bezier>(defaultValue);
  const curve = controlled ?? inner;
  const reduce = useReducedMotion();
  const set = (v: Bezier) => {
    const clean = v.map((n, i) => (i % 2 === 0 ? Math.min(1, Math.max(0, n)) : Math.min(Y_MAX, Math.max(Y_MIN, n)))) as Bezier;
    setInner(clean);
    onChange?.(clean);
  };
  const live = useRef(curve);
  live.current = curve;

  const glide = useRef<AnimationPlaybackControls | null>(null);
  useEffect(() => () => glide.current?.stop(), []);
  const goTo = (target: Bezier) => {
    glide.current?.stop();
    if (reduce) return set(target);
    const from = live.current;
    glide.current = animate(0, 1, {
      type: "spring",
      stiffness: 220,
      damping: 22,
      onUpdate: (t) => set(from.map((f, i) => f + (target[i] - f) * t) as Bezier),
    });
  };

  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; handle: 0 | 1 } | null>(null);
  const round = (n: number) => (snap > 0 ? Math.round(n / snap) * snap : n);
  const moveHandle = (handle: 0 | 1, clientX: number, clientY: number) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const sx = ((clientX - box.left) / box.width) * BOX;
    const sy = ((clientY - box.top) / box.height) * BOX;
    const x = round((sx - PAD) / (BOX - PAD * 2));
    const y = round(Y_MAX - ((sy - PAD) / (BOX - PAD * 2)) * (Y_MAX - Y_MIN));
    const next = [...live.current] as Bezier;
    next[handle * 2] = x;
    next[handle * 2 + 1] = y;
    set(next);
  };
  const handleProps = (handle: 0 | 1) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      glide.current?.stop();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, handle };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (drag.current?.id === e.pointerId) moveHandle(handle, e.clientX, e.clientY);
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
    onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      const s = e.shiftKey ? 0.1 : 0.01;
      const d: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] };
      if (!(e.key in d)) return;
      e.preventDefault();
      const next = [...live.current] as Bezier;
      next[handle * 2] += d[e.key][0];
      next[handle * 2 + 1] += d[e.key][1];
      set(next);
    },
  });

  const [x1, y1, x2, y2] = curve;
  const css = `cubic-bezier(${fmt(x1)}, ${fmt(y1)}, ${fmt(x2)}, ${fmt(y2)})`;
  const handleClass =
    "absolute flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full outline-none active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>span]:transition-transform hover:[&>span]:scale-125 active:[&>span]:scale-110";

  return (
    <div className={cn("flex w-[21rem] max-w-full items-stretch gap-3 rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div dir="ltr" className="relative shrink-0" style={{ width: BOX, height: BOX }}>
        <svg ref={svg} viewBox={`0 0 ${BOX} ${BOX}`} className="size-full rounded-xl bg-muted/50" aria-hidden>
          {grid &&
            [0, 0.25, 0.5, 0.75, 1].map((g) => (
              <g key={g} stroke="var(--border)" strokeWidth="1">
                <line x1={toX(g)} x2={toX(g)} y1={toY(Y_MIN)} y2={toY(Y_MAX)} />
                <line x1={toX(0)} x2={toX(1)} y1={toY(g)} y2={toY(g)} />
              </g>
            ))}
          <line x1={toX(0)} y1={toY(0)} x2={toX(x1)} y2={toY(y1)} stroke="var(--muted-foreground)" strokeWidth="1.2" strokeDasharray="3 3" />
          <line x1={toX(1)} y1={toY(1)} x2={toX(x2)} y2={toY(y2)} stroke="var(--muted-foreground)" strokeWidth="1.2" strokeDasharray="3 3" />
          <path
            d={`M ${toX(0)} ${toY(0)} C ${toX(x1)} ${toY(y1)}, ${toX(x2)} ${toY(y2)}, ${toX(1)} ${toY(1)}`}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx={toX(0)} cy={toY(0)} r="3" fill="var(--foreground)" />
          <circle cx={toX(1)} cy={toY(1)} r="3" fill="var(--foreground)" />
        </svg>
        {([0, 1] as const).map((h) => (
          <button
            key={h}
            type="button"
            aria-label={`${h === 0 ? "First" : "Second"} handle, x ${fmt(curve[h * 2])}, y ${fmt(curve[h * 2 + 1])}`}
            aria-roledescription="2D handle"
            className={handleClass}
            style={{ left: toX(curve[h * 2]), top: toY(curve[h * 2 + 1]) }}
            {...handleProps(h)}
          >
            <span className={cn("block size-3.5 rounded-full border-2 border-card shadow-raised", h === 0 ? "bg-chart-2" : "bg-chart-4")} />
          </button>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <code dir="ltr" className="block rounded-lg bg-muted px-2 py-1.5 font-mono text-[10.5px] leading-snug text-foreground break-all">
          {css}
        </code>
        <div className="rounded-lg bg-muted/60 p-2" aria-hidden>
          <div dir="ltr" className="relative h-4 me-4">
            <motion.span
              key={css + duration + String(reduce)}
              className="absolute top-0 block size-4 rounded-full bg-primary shadow-raised"
              initial={{ left: "0%" }}
              animate={{ left: reduce ? "100%" : ["0%", "100%"] }}
              transition={reduce ? { duration: 0 } : { duration, ease: curve, repeat: Infinity, repeatDelay: 0.5 }}
            />
          </div>
        </div>
        <div className="mt-auto flex flex-col" role="group" aria-label="Presets">
          {presets.map((p) => {
            const active = p.value.every((n, i) => Math.abs(n - curve[i]) < 0.005);
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={active}
                onClick={() => goTo(p.value)}
                className={cn(
                  "h-10 rounded-lg px-2 text-start text-xs font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
