// Pinch zoom card: a framed illustration that can be pinched with two fingers,
// panned with one, and reset with a double click. Zoom buttons, +/-/0 keys and
// a percentage readout keep the same range available without a touchscreen.
// The illustration is pure SVG and CSS gradients; no external image is loaded.

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type PinchZoomCardProps = {
  title?: string;
  caption?: string;
  /** Maximum zoom multiplier. */
  maxZoom?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

type Point = { x: number; y: number };
type View = { scale: number; x: number; y: number };

const MIN_ZOOM = 1;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function PinchZoomCard({
  title = "Coastal trail",
  caption = "Pinch, drag, or use the controls",
  maxZoom = 3,
  corner = 20,
  sound = true,
  className,
}: PinchZoomCardProps) {
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{
    startDistance: number;
    startScale: number;
    startX: number;
    startY: number;
    startPoint: Point;
  } | null>(null);
  const panStart = useRef<{ x: number; y: number; viewX: number; viewY: number } | null>(null);
  const viewRef = useRef<View>({ scale: 1, x: 0, y: 0 });
  const [view, setViewState] = useState<View>({ scale: 1, x: 0, y: 0 });

  const setView = (next: View) => {
    const bounded = clampView(next);
    viewRef.current = bounded;
    setViewState(bounded);
  };

  const clampView = (next: View): View => {
    const scale = clamp(next.scale, MIN_ZOOM, maxZoom);
    const stage = stageRef.current;
    if (!stage) return { ...next, scale };
    const rect = stage.getBoundingClientRect();
    const maxX = (rect.width * (scale - 1)) / 2;
    const maxY = (rect.height * (scale - 1)) / 2;
    return {
      scale,
      x: scale === 1 ? 0 : clamp(next.x, -maxX, maxX),
      y: scale === 1 ? 0 : clamp(next.y, -maxY, maxY),
    };
  };

  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const zoomBy = (factor: number) => {
    const nextScale = clamp(viewRef.current.scale * factor, MIN_ZOOM, maxZoom);
    setView({ ...viewRef.current, scale: nextScale });
    if (sound) playSound("tick", (nextScale - MIN_ZOOM) / (maxZoom - MIN_ZOOM));
  };

  const reset = () => {
    setView({ scale: 1, x: 0, y: 0 });
    if (sound) playSound("refresh");
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const mid = midpoint(a, b);
      gesture.current = {
        startDistance: Math.max(1, distance(a, b)),
        startScale: viewRef.current.scale,
        startX: viewRef.current.x,
        startY: viewRef.current.y,
        startPoint: mid,
      };
      panStart.current = null;
    } else if (pointers.current.size === 1) {
      panStart.current = {
        x: event.clientX,
        y: event.clientY,
        viewX: viewRef.current.x,
        viewY: viewRef.current.y,
      };
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()];
      const start = gesture.current;
      const nextScale = clamp(start.startScale * (distance(a, b) / start.startDistance), MIN_ZOOM, maxZoom);
      const mid = midpoint(a, b);
      setView({
        scale: nextScale,
        x: start.startX + (mid.x - start.startPoint.x),
        y: start.startY + (mid.y - start.startPoint.y),
      });
    } else if (pointers.current.size === 1 && panStart.current && viewRef.current.scale > 1) {
      const start = panStart.current;
      setView({
        scale: viewRef.current.scale,
        x: start.viewX + (event.clientX - start.x),
        y: start.viewY + (event.clientY - start.y),
      });
    }
  };

  const endPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (pointers.current.size === 0) panStart.current = null;
    if (pointers.current.size === 1) {
      const [remaining] = [...pointers.current.values()];
      panStart.current = {
        x: remaining.x,
        y: remaining.y,
        viewX: viewRef.current.x,
        viewY: viewRef.current.y,
      };
    }
  };

  return (
    <div className={cn("flex w-full max-w-sm flex-col gap-2", className)}>
      <div
        ref={stageRef}
        role="group"
        aria-label={`${title}. Pinch or drag to explore.`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onDoubleClick={reset}
        onKeyDown={(event) => {
          if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            zoomBy(1.25);
          } else if (event.key === "-") {
            event.preventDefault();
            zoomBy(0.8);
          } else if (event.key === "0") {
            event.preventDefault();
            reset();
          }
        }}
        style={{ borderRadius: corner, touchAction: "none" }}
        className="relative aspect-[4/3] w-full cursor-grab overflow-hidden border bg-muted shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        <motion.div
          animate={{ scale: view.scale, x: view.x, y: view.y }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 32 }}
          className="absolute inset-0 origin-center"
        >
          <svg viewBox="0 0 400 300" className="size-full" aria-hidden preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="pz-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity="0.85" />
                <stop offset="100%" stopColor="var(--chart-2)" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient id="pz-sea" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--chart-2)" />
                <stop offset="100%" stopColor="var(--chart-1)" />
              </linearGradient>
              <linearGradient id="pz-sand" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-3)" stopOpacity="0.9" />
                <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.7" />
              </linearGradient>
            </defs>
            <rect width="400" height="300" fill="url(#pz-sky)" />
            <circle cx="310" cy="70" r="28" fill="var(--chart-3)" opacity="0.9" />
            <path d="M0 150 Q60 110 120 142 T250 128 T400 150 V300 H0 Z" fill="url(#pz-sea)" opacity="0.9" />
            <path d="M0 200 Q80 160 150 190 T300 180 T400 205 V300 H0 Z" fill="url(#pz-sand)" />
            <path d="M0 236 Q90 205 170 228 T330 214 T400 240 V300 H0 Z" fill="var(--chart-5)" opacity="0.35" />
            <path d="M40 300 Q95 205 150 232 T255 300" fill="none" stroke="var(--background)" strokeWidth="8" strokeLinecap="round" opacity="0.8" />
            <path d="M80 92 q10 -14 20 0 M108 82 q9 -12 18 0" fill="none" stroke="var(--background)" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
            <g fill="var(--background)" opacity="0.85">
              <circle cx="60" cy="250" r="3" />
              <circle cx="330" cy="260" r="2.5" />
              <circle cx="290" cy="236" r="2" />
            </g>
          </svg>
        </motion.div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/55 to-transparent p-3 text-white">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-[11px] text-white/80">{caption}</p>
        </div>

        <span className="pointer-events-none absolute end-2 top-2 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums backdrop-blur">
          {Math.round(view.scale * 100)}%
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Maximize2 className="size-3.5" />
          Pinch or double-click to reset
        </p>
        <div className="flex items-center gap-0.5 rounded-full border bg-card p-0.5 shadow-card">
          <button
            type="button"
            onClick={() => zoomBy(0.8)}
            disabled={view.scale <= MIN_ZOOM}
            aria-label="Zoom out"
            className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Reset zoom"
            className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <RotateCcw className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.25)}
            disabled={view.scale >= maxZoom}
            aria-label="Zoom in"
            className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
