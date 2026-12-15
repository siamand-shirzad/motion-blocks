// Price chart: drag across the chart to measure the move between two days.
// A band opens between where you pressed and where your pointer is, two
// handles ride the line, and a pill above shows the change in money and
// percent, tinted green for a gain and red for a loss. Let go and the
// measurement stays; drag a handle to adjust either end, or tap the chart to
// clear it. Each handle is a real slider (arrow keys move it a day, Shift+arrow
// a week), so the whole thing works without a pointer. The plot stays
// left-to-right in RTL because time does.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type PricePoint = { date: Date; price: number };

export type PriceChartProps = {
  name?: string;
  data?: PricePoint[];
  /** Line thickness in px. */
  strokeWidth?: number;
  /** Fill under the line. */
  showArea?: boolean;
  /** Strength of the measured band, 0–100. */
  bandStrength?: number;
  height?: number;
  className?: string;
};

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function sample(): PricePoint[] {
  const rand = seeded(7);
  const end = new Date(2026, 11, 16);
  let p = 2410;
  return Array.from({ length: 90 }, (_, i) => {
    const date = new Date(end);
    date.setDate(end.getDate() - (89 - i));
    // A slow wave plus noise, so there are real rises and dips to measure.
    p *= 1 + Math.sin(i / 9) * 0.006 + (rand() - 0.48) * 0.03;
    return { date, price: p };
  });
}

const DEFAULT_DATA = sample();
const PAD_X = 10;
const PAD_TOP = 34;
const PAD_BOTTOM = 18;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

type Sel = { a: number; b: number } | null;

export function PriceChart({ name = "Ether", data = DEFAULT_DATA, strokeWidth = 2, showArea = true, bandStrength = 50, height = 180, className }: PriceChartProps) {
  const uid = useId().replace(/:/g, "");
  const [box, width] = useWidth<HTMLDivElement>();
  // Start with a measurement in place so the resting chart shows what it does.
  const [sel, setSel] = useState<Sel>(() => ({ a: Math.round(data.length * 0.35), b: Math.round(data.length * 0.72) }));
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; end: "a" | "b"; moved: boolean; fresh: boolean; startX: number } | null>(null);

  const n = data.length;
  const prices = data.map((d) => d.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const plotH = height - PAD_TOP - PAD_BOTTOM;
  const x = (i: number) => PAD_X + ((width - PAD_X * 2) * i) / (n - 1);
  const y = (p: number) => PAD_TOP + plotH * (1 - (p - lo) / (hi - lo || 1));
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.price).toFixed(1)}`).join("");
  const area = `${line}L${x(n - 1)},${PAD_TOP + plotH}L${x(0)},${PAD_TOP + plotH}Z`;

  const clampI = (i: number) => Math.max(0, Math.min(n - 1, i));
  const indexAt = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect();
    return clampI(Math.round(((clientX - r.left - PAD_X) / (r.width - PAD_X * 2)) * (n - 1)));
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const i = indexAt(e.clientX, e.currentTarget);
    e.currentTarget.setPointerCapture(e.pointerId);
    // Grab an existing handle if the press lands near one; otherwise start a new measurement.
    const near = (k: number) => Math.abs(x(k) - x(i)) < 14;
    if (sel && near(sel.b)) drag.current = { id: e.pointerId, end: "b", moved: false, fresh: false, startX: e.clientX };
    else if (sel && near(sel.a)) drag.current = { id: e.pointerId, end: "a", moved: false, fresh: false, startX: e.clientX };
    else {
      drag.current = { id: e.pointerId, end: "b", moved: false, fresh: true, startX: e.clientX };
      setSel({ a: i, b: i });
    }
    setDragging(true);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (Math.abs(e.clientX - d.startX) > 4) d.moved = true;
    const i = indexAt(e.clientX, e.currentTarget);
    setSel((s) => (s ? { ...s, [d.end]: i } : s));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    // A tap without a drag clears the measurement.
    if (d && (!d.moved || d.fresh)) setSel((s) => (s && s.a !== s.b && d.moved ? s : d.fresh ? null : s));
  };

  const view = sel ?? { a: Math.round(n * 0.35), b: Math.round(n * 0.72) };
  const lo_i = Math.min(view.a, view.b);
  const hi_i = Math.max(view.a, view.b);
  const from = data[lo_i];
  const to = data[hi_i];
  const change = to.price - from.price;
  const pct = (change / from.price) * 100;
  const up = change >= 0;
  const color = up ? "var(--success)" : "var(--destructive)";
  const measuring = sel !== null && sel.a !== sel.b;
  const pillX = Math.min(Math.max((x(lo_i) + x(hi_i)) / 2, 92), width - 92);

  const handleKey = (end: "a" | "b") => (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 7 : 1;
    const cur = (sel ?? view)[end];
    const map: Record<string, number> = { ArrowRight: cur + step, ArrowUp: cur + step, ArrowLeft: cur - step, ArrowDown: cur - step, Home: 0, End: n - 1 };
    if (e.key in map) {
      e.preventDefault();
      setSel({ ...(sel ?? view), [end]: clampI(map[e.key]) });
    } else if (e.key === "Escape") setSel(null);
  };

  return (
    <div className={cn("w-full max-w-md", className)}>
      <div className="mb-1 flex items-baseline gap-2">
        <span className="text-sm font-medium">{name}</span>
        <span dir="ltr" className="text-sm tabular-nums text-muted-foreground">{usd(data[n - 1].price)}</span>
        <span className="ms-auto text-[11px] text-muted-foreground">{measuring ? "Drag a handle to adjust" : "Drag to measure"}</span>
      </div>

      <div ref={box} dir="ltr" className="relative">
        <svg
          width={width}
          height={height}
          className={cn("block touch-pan-y select-none", dragging ? "cursor-grabbing" : "cursor-crosshair")}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <defs>
            <linearGradient id={`${uid}-area`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.18} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
            <clipPath id={`${uid}-band`}>
              <motion.rect y={0} height={height} initial={false} animate={{ attrX: x(lo_i), width: Math.max(0, x(hi_i) - x(lo_i)) }} transition={{ type: "spring", stiffness: 700, damping: 50 }} />
            </clipPath>
          </defs>

          {showArea && <path d={area} fill={`url(#${uid}-area)`} />}
          <path d={line} fill="none" stroke="var(--primary)" strokeOpacity={measuring ? 0.35 : 1} strokeWidth={strokeWidth} strokeLinejoin="round" style={{ transition: "stroke-opacity 250ms" }} />

          <AnimatePresence>
            {measuring && (
              <motion.g key="band" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <rect x={0} y={PAD_TOP - 6} width={width} height={plotH + 6} fill={color} fillOpacity={(bandStrength / 100) * 0.22} clipPath={`url(#${uid}-band)`} />
                <path d={area} fill={color} fillOpacity={(bandStrength / 100) * 0.25} clipPath={`url(#${uid}-band)`} />
                <path d={line} fill="none" stroke={color} strokeWidth={strokeWidth + 0.5} strokeLinejoin="round" clipPath={`url(#${uid}-band)`} />
                {[lo_i, hi_i].map((k, j) => (
                  <motion.g key={j} initial={false} animate={{ x: x(k), y: y(data[k].price) }} transition={{ type: "spring", stiffness: 700, damping: 40 }}>
                    <line x1={0} x2={0} y1={PAD_TOP - 6 - y(data[k].price)} y2={PAD_TOP + plotH - y(data[k].price)} stroke={color} strokeOpacity={0.5} strokeDasharray="2 3" />
                    <circle r={dragging ? 7 : 5.5} fill="var(--card)" stroke={color} strokeWidth={2.5} style={{ transition: "r 150ms" }} />
                  </motion.g>
                ))}
              </motion.g>
            )}
          </AnimatePresence>

          <text x={PAD_X} y={height - 4} fontSize={10} fill="var(--muted-foreground)">{day(data[0].date)}</text>
          <text x={width - PAD_X} y={height - 4} fontSize={10} textAnchor="end" fill="var(--muted-foreground)">{day(data[n - 1].date)}</text>
        </svg>

        <AnimatePresence>
          {measuring && (
            <motion.div
              key="pill"
              className="pointer-events-none absolute top-0 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border bg-popover px-2.5 py-1 text-[11px] font-medium tabular-nums shadow-raised"
              initial={{ opacity: 0, y: 6, scale: 0.9, left: pillX }}
              animate={{ opacity: 1, y: 0, scale: 1, left: pillX }}
              exit={{ opacity: 0, y: 4, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 600, damping: 34 }}
            >
              <span className="flex items-center" style={{ color }}>
                {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                {up ? "+" : "−"}
                {usd(Math.abs(change))} ({Math.abs(pct).toFixed(1)}%)
              </span>
              <span className="text-muted-foreground">
                {day(from.date)} → {day(to.date)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Keyboard path: each end of the measurement is a slider. */}
        <div className="mt-2 flex gap-2">
          {(["a", "b"] as const).map((end) => {
            const k = (sel ?? view)[end];
            return (
              <div
                key={end}
                role="slider"
                tabIndex={0}
                aria-label={end === "a" ? "Measure from" : "Measure to"}
                aria-valuemin={0}
                aria-valuemax={n - 1}
                aria-valuenow={k}
                aria-valuetext={`${day(data[k].date)}, ${usd(data[k].price)}`}
                onKeyDown={handleKey(end)}
                onFocus={() => !sel && setSel(view)}
                className="flex h-10 flex-1 items-center justify-between rounded-lg border bg-card px-2.5 text-[11px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="text-muted-foreground">{end === "a" ? "From" : "To"}</span>
                <span className="tabular-nums">{day(data[k].date)} · {usd(data[k].price)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
