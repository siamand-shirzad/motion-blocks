// Area chart card: a dashboard card with a title, the period total and its
// change, a range switch (7 / 30 / 90 days) and a two-series area chart.
// Hovering (or dragging a finger) shows a crosshair, a dot on each series and
// a tooltip that flips sides near the edges; the legend toggles series on and
// off. Switching the range redraws the chart with a short wipe in reading
// direction, and the total rolls to its new value. The chart itself stays
// left-to-right in RTL (time runs left to right), the card around it mirrors.
// Keyboard: the plot is focusable; ArrowLeft/Right step through days,
// Home/End jump, and the focused day is announced. Sized to its container
// with a ResizeObserver so text and strokes stay crisp.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/cn";

export type ChartPoint = { date: string; [series: string]: number | string };
export type ChartSeries = { key: string; label: string; color: string };

export type AreaChartCardProps = {
  title?: string;
  description?: string;
  data?: ChartPoint[];
  series?: ChartSeries[];
  ranges?: { days: number; label: string }[];
  defaultRange?: number;
  curve?: "smooth" | "linear";
  grid?: boolean;
  /** Plot height in px. */
  height?: number;
  /** Fill opacity of the areas, 0–100. */
  fill?: number;
  className?: string;
};

export const SAMPLE_SERIES: ChartSeries[] = [
  { key: "sales", label: "Sales", color: "var(--chart-1)" },
  { key: "collected", label: "Collected", color: "var(--chart-2)" },
];

export const SAMPLE_CHART: ChartPoint[] = Array.from({ length: 90 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 11, 15) - (89 - i) * 86400000);
  const weekday = d.getUTCDay();
  const season = 1 + i / 180;
  const weekend = weekday === 0 ? 0.35 : weekday === 6 ? 0.6 : 1;
  const noise = Math.sin(i * 1.7) * 0.18 + Math.sin(i * 0.31) * 0.22;
  const sales = Math.round(9200 * season * weekend * (1 + noise));
  return { date: d.toISOString().slice(0, 10), sales, collected: Math.round(sales * (0.72 + Math.sin(i * 0.5 + 1) * 0.12)) };
});

const usd = (n: number, compact = false) => n.toLocaleString("en-US", { style: "currency", currency: "USD", notation: compact ? "compact" : "standard", maximumFractionDigits: compact ? 1 : 0 });
const day = (iso: string, long = false) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", weekday: long ? "short" : undefined, timeZone: "UTC" });

/** Monotone-ish smoothing: Catmull-Rom converted to cubic Béziers, tension tamed to avoid overshoot. */
function pathFor(pts: [number, number][], smooth: boolean) {
  if (!pts.length) return "";
  if (!smooth) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("");
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const t = 0.16;
    d += `C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function Rolling({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return setShown(value);
    const c = animate(prev.current, value, { duration: 0.6, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    prev.current = value;
    return () => c.stop();
  }, [value, reduced]);
  return <>{usd(Math.round(shown))}</>;
}

export function AreaChartCard({
  title = "Sales and collections",
  description = "Issued invoices against payments received",
  data = SAMPLE_CHART,
  series = SAMPLE_SERIES,
  ranges = [{ days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: 90, label: "90 days" }],
  defaultRange = 30,
  curve = "smooth",
  grid = true,
  height = 200,
  fill = 28,
  className,
}: AreaChartCardProps) {
  const [range, setRange] = useState(defaultRange);
  const [off, setOff] = useState<string[]>([]);
  const [hot, setHot] = useState<number | null>(null);
  const [width, setWidth] = useState(600);
  const box = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = data.slice(-range);
  const before = data.slice(-range * 2, -range);
  const shown = series.filter((s) => !off.includes(s.key));
  const main = series[0]?.key;
  const total = rows.reduce((n, r) => n + Number(r[main] ?? 0), 0);
  const prevTotal = before.length === range ? before.reduce((n, r) => n + Number(r[main] ?? 0), 0) : null;
  const change = prevTotal ? ((total - prevTotal) / prevTotal) * 100 : null;

  const pad = { top: 12, bottom: 24, left: 4, right: 4 };
  const W = width, H = height;
  const max = useMemo(() => {
    const m = Math.max(1, ...rows.flatMap((r) => shown.map((s) => Number(r[s.key] ?? 0))));
    const step = 10 ** Math.floor(Math.log10(m));
    return Math.ceil(m / step) * step;
  }, [rows, shown]);
  const x = (i: number) => pad.left + (i / Math.max(1, rows.length - 1)) * (W - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - v / max) * (H - pad.top - pad.bottom);
  const ticks = [0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(rows.length / Math.max(2, Math.floor(W / 90)));

  const fromPointer = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const t = (clientX - r.left - pad.left) / (r.width - pad.left - pad.right);
    setHot(Math.max(0, Math.min(rows.length - 1, Math.round(t * (rows.length - 1)))));
  };
  const hotRow = hot !== null ? rows[Math.min(hot, rows.length - 1)] : null;
  const tipLeft = hot !== null ? x(Math.min(hot, rows.length - 1)) : 0;
  const flip = tipLeft > W * 0.6;

  return (
    <section aria-label={title} className={cn("flex w-full flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card", className)}>
      <header className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span dir="ltr" className="text-2xl font-semibold tracking-tight tabular-nums"><Rolling value={total} /></span>
            {change !== null && (
              <span dir="ltr" className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium tabular-nums", change >= 0 ? "bg-success/12 text-[color-mix(in_oklab,var(--success)_85%,var(--foreground))]" : "bg-destructive/10 text-destructive")}>
                {change >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                {Math.abs(change).toFixed(1)}%
              </span>
            )}
            <span className="text-xs text-muted-foreground">vs previous {range} days</span>
          </div>
        </div>
        <div role="radiogroup" aria-label="Range" className="flex rounded-lg bg-muted p-0.5">
          {ranges.map((r) => (
            <button
              key={r.days}
              type="button"
              role="radio"
              aria-checked={range === r.days}
              onClick={() => {
                setRange(r.days);
                setHot(null);
              }}
              className={cn("relative h-8 rounded-md px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", range === r.days ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {range === r.days && <motion.span layoutId={`${uid}-range`} className="absolute inset-0 rounded-md bg-card shadow-card ring-1 ring-border/60" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative">{r.label}</span>
            </button>
          ))}
        </div>
      </header>

      <div
        ref={box}
        dir="ltr"
        tabIndex={0}
        role="group"
        aria-label={`${title} chart, ${rows.length} days. Use arrow keys to read days.`}
        className="relative touch-pan-y rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ height: H }}
        onPointerMove={(e) => fromPointer(e.clientX)}
        onPointerDown={(e) => fromPointer(e.clientX)}
        onPointerLeave={() => setHot(null)}
        onBlur={() => setHot(null)}
        onKeyDown={(e) => {
          const last = rows.length - 1;
          if (e.key === "ArrowRight") setHot((h) => Math.min(last, (h ?? -1) + 1));
          else if (e.key === "ArrowLeft") setHot((h) => Math.max(0, (h ?? last + 1) - 1));
          else if (e.key === "Home") setHot(0);
          else if (e.key === "End") setHot(last);
          else if (e.key === "Escape") setHot(null);
          else return;
          e.preventDefault();
        }}
      >
        <svg width={W} height={H} className="block overflow-visible" aria-hidden>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={fill / 100} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {grid && ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray="3 4" />
              <text x={W - pad.right} y={y(t) - 4} textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">{usd(t, true)}</text>
            </g>
          ))}
          <line x1={pad.left} x2={W - pad.right} y1={y(0)} y2={y(0)} stroke="var(--border)" />
          {rows.map((r, i) =>
            i % labelEvery === 0 ? (
              <text key={r.date} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : "middle"} className="fill-muted-foreground text-[10px]">{day(r.date)}</text>
            ) : null,
          )}
          {/* A new range wipes in from the start of time. */}
          <motion.g key={`${range}-${shown.map((s) => s.key).join()}`} initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
            {[...shown].reverse().map((s) => {
              const pts = rows.map((r, i) => [x(i), y(Number(r[s.key] ?? 0))] as [number, number]);
              const line = pathFor(pts, curve === "smooth");
              return (
                <g key={s.key}>
                  <path d={`${line}L${x(rows.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={`url(#${uid}-${s.key})`} />
                  <path d={line} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}
          </motion.g>
          {hotRow && (
            <g>
              <line x1={tipLeft} x2={tipLeft} y1={pad.top} y2={y(0)} stroke="var(--foreground)" strokeOpacity={0.2} />
              {shown.map((s) => (
                <circle key={s.key} cx={tipLeft} cy={y(Number(hotRow[s.key] ?? 0))} r={4.5} fill={s.color} stroke="var(--card)" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>
        <AnimatePresence>
          {hotRow && (
            <motion.div
              role="status"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1, left: flip ? tipLeft - 12 : tipLeft + 12, x: flip ? "-100%" : "0%" }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ type: "spring", stiffness: 600, damping: 44 }}
              className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border bg-popover px-3 py-2 text-xs shadow-raised"
            >
              <p className="mb-1 font-medium">{day(String(hotRow.date), true)}</p>
              {shown.map((s) => (
                <p key={s.key} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  <span className="text-muted-foreground">{s.label}</span>
                  <span className="ms-auto ps-3 font-medium tabular-nums">{usd(Number(hotRow[s.key] ?? 0))}</span>
                </p>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="-mt-1 flex flex-wrap gap-1">
        {series.map((s) => {
          const on = !off.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => setOff((o) => (on ? (shown.length > 1 ? [...o, s.key] : o) : o.filter((k) => k !== s.key)))}
              className={cn("inline-flex h-8 items-center gap-2 rounded-md px-2 text-xs outline-none transition-opacity hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50", !on && "opacity-45")}
            >
              <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
