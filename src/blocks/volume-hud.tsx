// Volume HUD: the iOS volume indicator, a Liquid Glass pill on the edge of
// the screen. Press the phone's side buttons (or drag the pill) and it swells
// out of a thin sliver into a full slider; after a moment of quiet it slims
// back down. Drag past either end and the pill rubber-bands: it stretches in
// the direction you pull (and thins a little, like a held drop) with iOS's
// resistance curve, then springs back carrying your release velocity. The
// fill moves in 16 steps from the buttons, freely when dragged, and the
// speaker glyph follows the level. It is role="slider" with arrow keys, Page
// Up/Down, Home and End; pushing past an end from the keyboard gives the same
// little stretch. Reduced motion keeps the springs calm.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls } from "motion/react";
import { Pause, Play, Volume1, Volume2, VolumeX } from "lucide-react";

import { cn } from "@/lib/cn";

export type VolumeHudProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  /** Rubber-band resistance past the ends, 0.2 (stiff) to 1 (loose). */
  rubber?: number;
  /** Button presses per full sweep. */
  steps?: number;
  /** Spring stiffness for the snap back, 200–800. */
  stiffness?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const TRACK_H = 150;
const HIDE_MS = 1600;

const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(14px) saturate(200%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.02 0.01" numOctaves={2} seed={2} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

export function VolumeHud({ value: controlled, defaultValue = 0.5, onChange, rubber = 0.55, steps = 16, stiffness = 500, refraction = 14, className }: VolumeHudProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const [awake, setAwake] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [dragging, setDragging] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const over = useMotionValue(0); // px past an end: positive above the top, negative below the bottom
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const live = useRef({ value, onChange });
  live.current = { value, onChange };

  const set = (v: number) => {
    const next = Math.max(0, Math.min(1, v));
    if (next === live.current.value) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };
  const wake = (stay = false) => {
    setAwake(true);
    window.clearTimeout(hideTimer.current);
    if (!stay) hideTimer.current = window.setTimeout(() => setAwake(false), HIDE_MS);
  };
  useEffect(
    () => () => {
      window.clearTimeout(hideTimer.current);
      anim.current?.stop();
    },
    [],
  );

  const relax = (velocity = 0) => {
    anim.current?.stop();
    anim.current = animate(over, 0, reduce ? { type: "spring", stiffness: 500, damping: 50 } : { type: "spring", stiffness, damping: 22, velocity });
  };
  // A nudge past an end (from the buttons or keys): a quick stretch and release.
  const bump = (dir: 1 | -1) => {
    anim.current?.stop();
    if (reduce) return;
    anim.current = animate(over, 0, { type: "spring", stiffness, damping: 14, velocity: dir * 420 });
  };
  const nudge = (dir: 1 | -1, size = 1 / steps) => {
    wake();
    const at = live.current.value;
    if ((dir > 0 && at >= 1) || (dir < 0 && at <= 0)) return bump(dir);
    set(Math.round((at + dir * size) * steps) / steps);
  };

  const drag = useRef<{ id: number; y: number; from: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop();
    wake(true);
    drag.current = { id: e.pointerId, y: e.clientY, from: value + over.get() / TRACK_H };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = d.from - (e.clientY - d.y) / TRACK_H;
    set(raw);
    const past = raw > 1 ? (raw - 1) * TRACK_H : raw < 0 ? raw * TRACK_H : 0;
    over.set(past ? rubberBand(past, TRACK_H, rubber) : 0);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    relax(over.getVelocity());
    wake();
  };

  // The pill stretches toward the pull and thins a touch, anchored at the opposite end.
  const scaleY = useTransform(over, (o) => 1 + Math.abs(o) / TRACK_H);
  const scaleX = useTransform(over, (o) => 1 - Math.min(0.22, (Math.abs(o) / TRACK_H) * 0.6));
  const originY = useTransform(over, (o) => (o >= 0 ? 1 : 0));

  const Glyph = value === 0 ? VolumeX : value < 0.5 ? Volume1 : Volume2;
  const sideBtn = "absolute -start-[5px] z-10 w-[5px] rounded-s-sm bg-muted-foreground transition-transform active:-translate-x-px active:scale-x-75 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 rtl:active:translate-x-px before:absolute before:-inset-x-4 before:-inset-y-1";

  return (
    <div className={cn("relative h-72 w-[19rem] ps-[5px]", className)}>
      {glass.svg}
      {/* The phone's volume buttons. */}
      <button type="button" aria-label="Volume up" onClick={() => nudge(1)} className={cn(sideBtn, "top-16 h-10")} />
      <button type="button" aria-label="Volume down" onClick={() => nudge(-1)} className={cn(sideBtn, "top-28 h-10")} />

      <div className="relative isolate size-full overflow-hidden rounded-[2rem] bg-[linear-gradient(200deg,var(--chart-4),var(--chart-1)_50%,var(--foreground))] shadow-raised">
        {/* Now playing, for context. */}
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 p-4 text-primary-foreground">
          <span aria-hidden className="size-14 shrink-0 rounded-xl bg-[conic-gradient(from_200deg,var(--chart-3),var(--chart-5),var(--chart-4),var(--chart-2),var(--chart-3))] shadow-raised" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">Holocene</span>
            <span className="block truncate text-xs opacity-75">Bon Iver · Bon Iver, Bon Iver</span>
          </span>
          <motion.button type="button" whileTap={{ scale: 0.85 }} aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying((p) => !p)} className="flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {playing ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}
          </motion.button>
        </div>

        {/* The HUD. */}
        {/* The wrapper is the drag surface, so even the slim sliver has a finger-sized target. */}
        <div
          className="absolute start-0 top-1/2 flex -translate-y-1/2 cursor-grab touch-none items-center px-3 active:cursor-grabbing"
          style={{ height: TRACK_H }}
          onPointerEnter={(e) => e.pointerType === "mouse" && wake()}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <motion.div
            role="slider"
            tabIndex={0}
            aria-label="Volume"
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(value * 100)}
            aria-valuetext={`${Math.round(value * 100)}%`}
            onFocus={() => wake()}
            onKeyDown={(e) => {
              const k: Record<string, [1 | -1, number]> = { ArrowUp: [1, 1 / steps], ArrowRight: [1, 1 / steps], ArrowDown: [-1, 1 / steps], ArrowLeft: [-1, 1 / steps], PageUp: [1, 0.25], PageDown: [-1, 0.25] };
              if (e.key in k) nudge(...k[e.key]);
              else if (e.key === "Home") set(0);
              else if (e.key === "End") set(1);
              else return;
              e.preventDefault();
              wake();
            }}
            style={{ scaleY, scaleX, originY, ...glass.style }}
            animate={{ width: awake ? 46 : 8, opacity: awake ? 1 : 0.7 }}
            transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 520, damping: awake ? 24 : 32 }}
            className="relative h-full overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--card)_30%,transparent)] shadow-[inset_0_1px_0_color-mix(in_oklab,var(--card)_70%,transparent),inset_0_0_0_1px_color-mix(in_oklab,var(--card)_30%,transparent),0_10px_30px_-10px_color-mix(in_oklab,var(--foreground)_50%,transparent)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <motion.span
              aria-hidden
              className="absolute inset-x-0 bottom-0 bg-card"
              initial={false}
              animate={{ height: `${value * 100}%` }}
              transition={dragging ? { duration: 0 } : { type: "spring", stiffness: 600, damping: 40 }}
            />
            <motion.span aria-hidden className="absolute inset-x-0 bottom-2.5 flex justify-center text-muted-foreground" animate={{ opacity: awake ? 1 : 0, scale: awake ? 1 : 0.6 }}>
              <Glyph className="size-[18px]" />
            </motion.span>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
