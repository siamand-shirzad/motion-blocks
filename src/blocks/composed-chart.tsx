// Composed chart: bars, a line and a shaded band on one set of axes — monthly
// revenue as bars, operating margin as a line on its own scale, and the
// planned target as a soft area behind them. Hovering a month raises its bar,
// drops a crosshair and slides a tooltip along with every series for that
// month; the other bars fade back. The plot is one focusable element: arrow
// keys move between months and the reading is announced. The plot itself
// stays left-to-right in RTL (time reads that way); the legend follows the page.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type ComposedDatum = { label: string; revenue: number; margin: number; target: number };

export type ComposedChartProps = {
  data?: ComposedDatum[];
  /** Bar corner radius in px. */
  barRadius?: number;
  /** Bar width as a share of each month's slot, 20–90. */
  barWidth?: number;
  /** Curve the margin line and target band. */
  smooth?: boolean;
  /** Show the target band behind the bars. */
  showTarget?: boolean;
  height?: number;
  className?: string;
};

const DEFAULT_DATA: ComposedDatum[] = [
  { label: "Jan", revenue: 182, margin: 14, target: 170 },
  { label: "Feb", revenue: 168, margin: 11, target: 175 },
  { label: "Mar", revenue: 214, margin: 18, target: 185 },
  { label: "Apr", revenue: 231, margin: 21, target: 195 },
  { label: "May", revenue: 205, margin: 16, target: 205 },
  { label: "Jun", revenue: 248, margin: 23, target: 215 },
  { label: "Jul", revenue: 262, margin: 24, target: 225 },
  { label: "Aug", revenue: 239, margin: 19, target: 235 },
  { label: "Sep", revenue: 276, margin: 26, target: 245 },
  { label: "Oct", revenue: 298, margin: 28, target: 255 },
  { label: "Nov", revenue: 285, margin: 25, target: 265 },
  { label: "Dec", revenue: 321, margin: 31, target: 275 },
];

const PAD = { top: 10, right: 8, bottom: 22, left: 8 };

/** Width of an element, kept current with a ResizeObserver. */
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

/** A path through points; with `smooth`, a Catmull-Rom curve with gentle tension. */
function linePath(pts: [number, number][], smooth: boolean) {
  if (!pts.length) return "";
  if (!smooth) return pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join("");
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    d += `C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const money = (k: number) => `$${k}k`;

export function ComposedChart({ data = DEFAULT_DATA, barRadius = 4, barWidth = 56, smooth = true, showTarget = true, height = 180, className }: ComposedChartProps) {
  const uid = useId().replace(/:/g, "");
  const [box, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);

  const n = data.length;
  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const slot = plotW / n;
  const maxMoney = Math.max(...data.map((d) => Math.max(d.revenue, d.target))) * 1.1;
  const maxMargin = Math.max(...data.map((d) => d.margin)) * 1.25;
  const cx = (i: number) => PAD.left + slot * (i + 0.5);
  const yMoney = (v: number) => PAD.top + plotH * (1 - v / maxMoney);
  const yMargin = (v: number) => PAD.top + plotH * (1 - v / maxMargin);
  const bw = Math.max(2, slot * (barWidth / 100));
  const base = PAD.top + plotH;

  const marginPts = data.map((d, i) => [cx(i), yMargin(d.margin)] as [number, number]);
  const targetPts = data.map((d, i) => [cx(i), yMoney(d.target)] as [number, number]);
  const targetLine = linePath(targetPts, smooth);
  const targetArea = `${targetLine}L${cx(n - 1)},${base}L${cx(0)},${base}Z`;

  const shown = active ?? n - 1;
  const d = data[shown];
  const engaged = active !== null;

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - PAD.left) / slot);
    setActive(Math.max(0, Math.min(n - 1, i)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, number> = { ArrowRight: shown + 1, ArrowLeft: shown - 1, Home: 0, End: n - 1 };
    if (e.key in map) {
      e.preventDefault();
      setActive(Math.max(0, Math.min(n - 1, map[e.key])));
    } else if (e.key === "Escape") setActive(null);
  };

  // The tooltip sits beside the crosshair, on whichever side has room.
  const tipLeft = cx(shown) < width / 2 ? cx(shown) + 12 : cx(shown) - 12 - 128;

  return (
    <div className={cn("w-full max-w-lg", className)}>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-chart-1" />Revenue</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full bg-chart-4" />Margin</span>
        {showTarget && <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-chart-2/40" />Target</span>}
      </div>
      <div
        ref={box}
        dir="ltr"
        tabIndex={0}
        role="img"
        aria-label={`Revenue, margin and target by month. ${d.label}: revenue ${money(d.revenue)}, margin ${d.margin}%, target ${money(d.target)}. Use arrow keys to move between months.`}
        className="relative rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onKeyDown={onKey}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setActive(null);
        }}
      >
        <svg width={width} height={height} className="block touch-pan-y select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setActive(null)}>
          <defs>
            <linearGradient id={`${uid}-target`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <line key={f} x1={PAD.left} x2={width - PAD.right} y1={PAD.top + plotH * (1 - f)} y2={PAD.top + plotH * (1 - f)} stroke="var(--border)" strokeDasharray="2 4" />
          ))}
          <line x1={PAD.left} x2={width - PAD.right} y1={base} y2={base} stroke="var(--border)" />

          <AnimatePresence>
            {showTarget && (
              <motion.g key="target" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <path d={targetArea} fill={`url(#${uid}-target)`} />
                <path d={targetLine} fill="none" stroke="var(--chart-2)" strokeWidth={1.5} strokeDasharray="4 3" />
              </motion.g>
            )}
          </AnimatePresence>

          {data.map((row, i) => {
            const h = base - yMoney(row.revenue);
            const on = i === shown;
            return (
              <motion.rect
                key={row.label}
                x={cx(i) - bw / 2}
                width={bw}
                rx={Math.min(barRadius, bw / 2)}
                fill="var(--chart-1)"
                initial={{ y: base, height: 0 }}
                animate={{ y: base - h * (on && engaged ? 1.03 : 1), height: h * (on && engaged ? 1.03 : 1), opacity: engaged && !on ? 0.35 : 0.9 }}
                transition={{ type: "spring", stiffness: 380, damping: 30}}
              />
            );
          })}

          <motion.path
            d={linePath(marginPts, smooth)}
            fill="none"
            stroke="var(--chart-4)"
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] as const }}
          />

          <motion.line
            y1={PAD.top}
            y2={base}
            stroke="var(--foreground)"
            strokeOpacity={0.25}
            strokeDasharray="3 3"
            initial={false}
            animate={{ x1: cx(shown), x2: cx(shown), opacity: engaged || focused ? 1 : 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 40 }}
          />
          <motion.circle
            r={4.5}
            fill="var(--card)"
            stroke="var(--chart-4)"
            strokeWidth={2.5}
            initial={false}
            animate={{ cx: cx(shown), cy: yMargin(d.margin) }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
          />

          {data.map((row, i) =>
            n <= 12 || i % 2 === 0 ? (
              <text key={row.label} x={cx(i)} y={height - 6} textAnchor="middle" fontSize={10} fill={i === shown && engaged ? "var(--foreground)" : "var(--muted-foreground)"}>
                {row.label}
              </text>
            ) : null,
          )}
        </svg>

        <AnimatePresence>
          {(engaged || focused) && (
            <motion.div
              key="tip"
              className="pointer-events-none absolute top-0 w-32 rounded-lg border bg-popover px-2.5 py-2 text-[11px] shadow-raised"
              initial={{ opacity: 0, y: 4, left: tipLeft }}
              animate={{ opacity: 1, y: 0, left: tipLeft }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ type: "spring", stiffness: 500, damping: 36 }}
            >
              <div className="mb-1 font-medium text-foreground">{d.label} 2026</div>
              <Row swatch="bg-chart-1" label="Revenue" value={money(d.revenue)} />
              <Row swatch="bg-chart-4" label="Margin" value={`${d.margin}%`} />
              {showTarget && <Row swatch="bg-chart-2" label="Target" value={money(d.target)} />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <span className="sr-only" aria-live="polite">
        {focused ? `${d.label}: revenue ${money(d.revenue)}, margin ${d.margin}%${showTarget ? `, target ${money(d.target)}` : ""}` : ""}
      </span>
    </div>
  );
}

function Row({ swatch, label, value }: { swatch: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-muted-foreground">
      <span className={cn("size-1.5 rounded-full", swatch)} />
      {label}
      <span className="ms-auto tabular-nums text-foreground">{value}</span>
    </div>
  );
}
