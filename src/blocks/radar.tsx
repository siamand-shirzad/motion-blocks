// Radar: an editable radar (spider) chart. Each axis has a handle at its
// value; drag a handle in or out along its spoke and the shape stretches after
// it on a spring, with the value shown beside the label. A faint second shape
// can show a reference (say, the team average) to compare against. Every
// handle is a real slider: focus it and use the arrow keys (Shift for bigger
// steps), Home and End. Touch targets are 40px. The chart is a circle, so it
// looks the same in RTL; labels and numbers stay readable either way.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type RadarAxis = { label: string; value: number; reference?: number };

export type RadarProps = {
  axes?: RadarAxis[];
  onChange?: (values: number[]) => void;
  /** Number of grid rings, 2–8. */
  rings?: number;
  /** Values snap to this step. */
  step?: number;
  /** Show the reference shape. */
  showReference?: boolean;
  /** How lively the shape follows, 0 (none) to 100. */
  bounce?: number;
  /** Diameter of the chart in px (it shrinks to fit narrower containers). */
  size?: number;
  className?: string;
};

const DEFAULT_AXES: RadarAxis[] = [
  { label: "Design", value: 82, reference: 60 },
  { label: "Frontend", value: 74, reference: 70 },
  { label: "Backend", value: 45, reference: 65 },
  { label: "Data", value: 38, reference: 50 },
  { label: "Product", value: 68, reference: 55 },
  { label: "Writing", value: 77, reference: 48 },
];

const LABEL_ROOM = 34;

export function Radar({ axes = DEFAULT_AXES, onChange, rings = 4, step = 1, showReference = true, bounce = 40, size = 240, className }: RadarProps) {
  const [values, setValues] = useState(() => axes.map((a) => a.value));
  useEffect(() => setValues(axes.map((a) => a.value)), [axes]);
  const [dragging, setDragging] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(size);
  useEffect(() => {
    const el = wrap.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setFit(Math.min(size, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  const n = axes.length;
  const S = fit;
  const c = S / 2;
  const R = c - LABEL_ROOM;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number) => [c + Math.cos(angle(i)) * R * (v / 100), c + Math.sin(angle(i)) * R * (v / 100)] as const;
  const shape = (vals: number[]) => vals.map((v, i) => pt(i, v)).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("") + "Z";
  const spring = { type: "spring" as const, stiffness: 420, damping: 34 - bounce * 0.24 };

  const update = (i: number, v: number) => {
    const snapped = Math.max(0, Math.min(100, Math.round(v / step) * step));
    setValues((prev) => {
      if (prev[i] === snapped) return prev;
      const next = prev.map((p, k) => (k === i ? snapped : p));
      onChange?.(next);
      return next;
    });
  };

  const onDown = (i: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    setDragging(i);
  };
  const onMove = (i: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging !== i || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const dx = e.clientX - (r.left + c);
    const dy = e.clientY - (r.top + c);
    // Project the pointer onto this spoke: only the distance along it counts.
    const along = dx * Math.cos(angle(i)) + dy * Math.sin(angle(i));
    update(i, (along / R) * 100);
  };
  const onKey = (i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    const big = Math.max(step, 10);
    const map: Record<string, number> = {
      ArrowUp: values[i] + (e.shiftKey ? big : step),
      ArrowRight: values[i] + (e.shiftKey ? big : step),
      ArrowDown: values[i] - (e.shiftKey ? big : step),
      ArrowLeft: values[i] - (e.shiftKey ? big : step),
      PageUp: values[i] + big,
      PageDown: values[i] - big,
      Home: 0,
      End: 100,
    };
    if (e.key in map) {
      e.preventDefault();
      update(i, map[e.key]);
    }
  };

  const avg = Math.round(values.reduce((s, v) => s + v, 0) / n);

  return (
    <div ref={wrap} dir="ltr" className={cn("relative mx-auto select-none", className)} style={{ width: S, height: S }}>
      <svg width={S} height={S} className="absolute inset-0 overflow-visible">
        {Array.from({ length: rings }, (_, k) => {
          const f = ((k + 1) / rings) * 100;
          return <path key={k} d={shape(Array(n).fill(f))} fill={k === rings - 1 ? "var(--muted)" : "none"} fillOpacity={0.5} stroke="var(--border)" />;
        })}
        {axes.map((_, i) => {
          const [x, y] = pt(i, 100);
          return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--border)" />;
        })}

        {showReference && axes.some((a) => a.reference !== undefined) && (
          <motion.path
            d={shape(axes.map((a) => a.reference ?? 0))}
            fill="var(--chart-2)"
            fillOpacity={0.1}
            stroke="var(--chart-2)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
        )}

        <motion.path
          initial={false}
          animate={{ d: shape(values) }}
          transition={spring}
          fill="var(--primary)"
          fillOpacity={0.18}
          stroke="var(--primary)"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        <text x={c} y={c + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--foreground)" className="tabular-nums">
          {avg}
        </text>
      </svg>

      {axes.map((a, i) => {
        const [lx, ly] = [c + Math.cos(angle(i)) * (R + 18), c + Math.sin(angle(i)) * (R + 18)];
        const [hx, hy] = pt(i, values[i]);
        const active = dragging === i;
        return (
          <div key={a.label}>
            <div
              className={cn("pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-center text-[10px] leading-tight", active ? "text-foreground" : "text-muted-foreground")}
              style={{ left: lx, top: ly }}
            >
              {a.label}
              <div className="font-semibold tabular-nums text-foreground">{values[i]}</div>
            </div>
            <motion.div
              role="slider"
              tabIndex={0}
              aria-label={a.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={values[i]}
              aria-orientation="vertical"
              className={cn(
                "group absolute -ms-5 -mt-5 flex size-10 touch-none items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                active ? "cursor-grabbing" : "cursor-grab",
              )}
              style={{ left: 0, top: 0 }}
              initial={false}
              animate={{ x: hx, y: hy }}
              transition={spring}
              onPointerDown={onDown(i)}
              onPointerMove={onMove(i)}
              onPointerUp={() => setDragging(null)}
              onPointerCancel={() => setDragging(null)}
              onKeyDown={onKey(i)}
            >
              <motion.span
                className="block size-3 rounded-full border-2 border-primary bg-card shadow-card"
                animate={{ scale: active ? 1.5 : 1 }}
                whileHover={{ scale: 1.3 }}
                transition={{ type: "spring", stiffness: 600, damping: 22 }}
              />
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
