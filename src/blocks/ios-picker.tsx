// iOS picker: the wheel picker, drawn as real 3D drums. Drag a column and its
// rows roll around the cylinder, tilting and fading toward the rims; flick it
// and it coasts, with the landing row projected from your velocity
// (velocity × 0.2 s) so it settles exactly on a row, on a spring that carries
// the flick's speed. Past the first or last row it rubber-bands with iOS's
// resistance curve. The mouse wheel steps a row at a time, a tap on a row
// spins to it, and a new touch catches a spinning drum. The centre selection
// band is Liquid Glass. Each column is a role="spinbutton" with arrows, Page
// Up/Down, Home and End, and its value text is announced. Digits stay LTR.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import { AlarmClock } from "lucide-react";

import { cn } from "@/lib/cn";

export type IosPickerColumn = { label: string; options: string[]; width?: string; align?: "start" | "center" | "end" };

export type IosPickerProps = {
  columns?: IosPickerColumn[];
  defaultValue?: number[];
  onChange?: (value: string[]) => void;
  /** How sharply the drum curves, 0.15 (flat) to 0.45 (tight). */
  curvature?: number;
  /** Rubber-band resistance past the ends, 0.2 (stiff) to 1 (loose). */
  rubber?: number;
  /** Spring stiffness for settling on a row, 150–600. */
  stiffness?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const ROW_H = 34;
const VISIBLE = 6; // rows of height in the window
const RENDER = 7; // rows rendered each side of the selection
const PROJECT_S = 0.2;

const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

const DEFAULT_COLUMNS: IosPickerColumn[] = [
  { label: "Hour", options: Array.from({ length: 12 }, (_, i) => String(i + 1)), width: "w-14", align: "end" },
  { label: "Minute", options: Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")), width: "w-14", align: "center" },
  { label: "Period", options: ["AM", "PM"], width: "w-14", align: "start" },
];

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(18px) saturate(190%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.01 0.016" numOctaves={2} seed={8} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

/** One row on the drum: placed by its angle around the cylinder. */
function DrumRow({ index, offset, curvature, text, align }: { index: number; offset: MotionValue<number>; curvature: number; text: string; align: string }) {
  const radius = ROW_H / curvature;
  const theta = useTransform(offset, (o) => ((index * ROW_H + o) / ROW_H) * curvature);
  const y = useTransform(theta, (t) => (Math.abs(t) > Math.PI / 2 ? Math.sign(t) * radius : radius * Math.sin(t)));
  const rotateX = useTransform(theta, (t) => (-Math.max(-Math.PI / 2, Math.min(Math.PI / 2, t)) * 180) / Math.PI);
  const opacity = useTransform(theta, (t) => (Math.abs(t) >= Math.PI / 2 ? 0 : Math.pow(Math.cos(t), 1.6)));
  return (
    <motion.div
      aria-hidden
      style={{ y, rotateX, opacity, height: ROW_H, top: `calc(50% - ${ROW_H / 2}px)` }}
      className={cn("absolute inset-x-0 flex items-center px-1 text-xl tabular-nums [backface-visibility:hidden]", align)}
    >
      {text}
    </motion.div>
  );
}

function Drum({ column, initial, onIndex, curvature, rubber, stiffness }: { column: IosPickerColumn; initial: number; onIndex: (i: number) => void; curvature: number; rubber: number; stiffness: number }) {
  const n = column.options.length;
  const reduce = useReducedMotion();
  const offset = useMotionValue(-initial * ROW_H);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const [index, setIndex] = useState(initial);
  const wheelLock = useRef(0);
  const el = useRef<HTMLDivElement>(null);
  const min = -(n - 1) * ROW_H;
  const viewH = ROW_H * VISIBLE;

  // Report the row under the band as it passes, like the picker's detents.
  useMotionValueEvent(offset, "change", (o) => {
    const i = Math.max(0, Math.min(n - 1, Math.round(-o / ROW_H)));
    if (i !== index) {
      setIndex(i);
      onIndex(i);
    }
  });
  useEffect(() => () => anim.current?.stop(), []);

  const settle = (i: number, velocity = 0) => {
    const target = -Math.max(0, Math.min(n - 1, i)) * ROW_H;
    anim.current?.stop();
    anim.current = animate(offset, target, reduce ? { type: "spring", stiffness: 500, damping: 55 } : { type: "spring", stiffness, damping: 2 * Math.sqrt(stiffness) * 0.95, velocity });
  };

  // Wheel: one row per notch (trackpads accumulate).
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      // At an end, let the page scroll on instead of trapping the wheel.
      const at = Math.round(-offset.get() / ROW_H);
      if ((e.deltaY < 0 && at <= 0) || (e.deltaY > 0 && at >= n - 1)) return;
      e.preventDefault();
      wheelLock.current += e.deltaY;
      if (Math.abs(wheelLock.current) < 30) return;
      const step = Math.sign(wheelLock.current);
      wheelLock.current = 0;
      settle(Math.round(-offset.get() / ROW_H) + step);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
    // settle reads the latest props through the closure created at the latest render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, stiffness]);

  const drag = useRef<{ id: number; y: number; from: number; moved: boolean } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop(); // catch a spinning drum
    drag.current = { id: e.pointerId, y: e.clientY, from: offset.get(), moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 3) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const raw = d.from + dy;
    offset.set(raw > 0 ? rubberBand(raw, viewH, rubber) : raw < min ? min + rubberBand(raw - min, viewH, rubber) : raw);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      // A tap above or below the band spins to that row.
      const rect = e.currentTarget.getBoundingClientRect();
      const rows = Math.round((e.clientY - (rect.top + rect.height / 2)) / ROW_H);
      if (rows) settle(index + rows);
      return;
    }
    const v = offset.getVelocity();
    const projected = offset.get() + v * PROJECT_S;
    settle(Math.round(-projected / ROW_H), v);
  };

  return (
    <div
      ref={el}
      role="spinbutton"
      tabIndex={0}
      aria-label={column.label}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={n - 1}
      aria-valuetext={column.options[index]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={(e) => {
        const k: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 };
        if (e.key in k) settle(index + k[e.key]);
        else if (e.key === "Home") settle(0);
        else if (e.key === "End") settle(n - 1);
        else return;
        e.preventDefault();
      }}
      className={cn("relative cursor-grab touch-none select-none rounded-xl [perspective:600px] [transform-style:preserve-3d] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing", column.width ?? "w-16")}
      style={{ height: viewH }}
    >
      {column.options.map((text, i) =>
        Math.abs(i - index) <= RENDER ? (
          <DrumRow key={i} index={i} offset={offset} curvature={curvature} text={text} align={column.align === "end" ? "justify-end" : column.align === "start" ? "justify-start" : "justify-center"} />
        ) : null,
      )}
    </div>
  );
}

export function IosPicker({ columns = DEFAULT_COLUMNS, defaultValue = [6, 30, 0], onChange, curvature = 0.32, rubber = 0.55, stiffness = 300, refraction = 14, className }: IosPickerProps) {
  const glass = useGlass(refraction);
  const [picked, setPicked] = useState(() => columns.map((c, i) => c.options[defaultValue[i] ?? 0]));
  const [saved, setSaved] = useState<string | null>(null);
  const live = useRef(picked);
  live.current = picked;

  return (
    <div className={cn("relative isolate flex h-72 w-[19rem] flex-col overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_80%_0%,var(--chart-3),transparent_50%),radial-gradient(circle_at_0%_100%,var(--chart-4),transparent_55%),var(--chart-1)] p-3 shadow-raised", className)}>
      {glass.svg}
      <div className="flex items-center justify-between px-1 pb-2 text-primary-foreground">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <AlarmClock className="size-4" /> {saved ? `Alarm ${saved}` : "New Alarm"}
        </span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => setSaved(live.current.join(" ").replace(/^(\d+) (\d+)/, "$1:$2"))}
          className="h-9 rounded-full bg-[color-mix(in_oklab,var(--card)_30%,transparent)] px-4 text-xs font-semibold backdrop-blur-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Save
        </motion.button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-[1.6rem] bg-[color-mix(in_oklab,var(--card)_72%,transparent)] shadow-raised backdrop-blur-xl">
        {/* The glass selection band sits behind the drums. */}
        <div
          aria-hidden
          style={{ height: ROW_H, ...glass.style }}
          className="absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-xl bg-[color-mix(in_oklab,var(--muted)_80%,transparent)] shadow-[inset_0_1px_0_color-mix(in_oklab,var(--card)_90%,transparent),inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_6%,transparent)]"
        />
        <div dir="ltr" role="group" aria-label="Alarm time" className="relative flex gap-1 [mask-image:linear-gradient(transparent,var(--foreground)_22%,var(--foreground)_78%,transparent)]">
          {columns.map((c, ci) => (
            <Drum
              key={c.label}
              column={c}
              initial={defaultValue[ci] ?? 0}
              curvature={curvature}
              rubber={rubber}
              stiffness={stiffness}
              onIndex={(i) => {
                const next = [...live.current];
                next[ci] = c.options[i];
                live.current = next;
                setPicked(next);
                setSaved(null);
                onChange?.(next);
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
