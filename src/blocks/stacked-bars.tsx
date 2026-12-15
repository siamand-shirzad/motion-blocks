// Stacked bars: monthly totals split into series (traffic sources here).
// Hovering a segment picks out its whole series: that colour stays lit in
// every bar while the rest fade, the hovered segment swells slightly, and a
// readout names the month, series, value and share. Hovering the legend does
// the same for a series alone. Switch to 100% mode and the bars re-stack to
// shares on a spring. Keyboard: the legend items are buttons, and the plot is
// focusable — Left/Right pick a month, Up/Down a series. Bars run from the
// inline start, so they mirror in RTL; numbers stay LTR.

import { useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type StackedSeries = { key: string; label: string; color: string };
export type StackedRow = { label: string; values: Record<string, number> };

export type StackedBarsProps = {
  series?: StackedSeries[];
  rows?: StackedRow[];
  /** Show each bar as 100% shares instead of totals. */
  normalized?: boolean;
  /** Bar corner radius in px. */
  corner?: number;
  /** Gap between stacked segments in px. */
  segmentGap?: number;
  /** Bar width as a share of its slot, 20–100. */
  barWidth?: number;
  height?: number;
  className?: string;
};

const DEFAULT_SERIES: StackedSeries[] = [
  { key: "organic", label: "Organic", color: "var(--chart-1)" },
  { key: "paid", label: "Paid", color: "var(--chart-2)" },
  { key: "referral", label: "Referral", color: "var(--chart-3)" },
  { key: "social", label: "Social", color: "var(--chart-4)" },
];

const DEFAULT_ROWS: StackedRow[] = [
  { label: "Jan", values: { organic: 4200, paid: 1800, referral: 900, social: 650 } },
  { label: "Feb", values: { organic: 4500, paid: 1600, referral: 1100, social: 720 } },
  { label: "Mar", values: { organic: 5100, paid: 2300, referral: 1000, social: 980 } },
  { label: "Apr", values: { organic: 4800, paid: 2900, referral: 1300, social: 1150 } },
  { label: "May", values: { organic: 5600, paid: 2600, referral: 1500, social: 1400 } },
  { label: "Jun", values: { organic: 6200, paid: 3100, referral: 1450, social: 1720 } },
];

type Pick = { row: number; series: number } | null;

export function StackedBars({
  series = DEFAULT_SERIES,
  rows = DEFAULT_ROWS,
  normalized = false,
  corner = 6,
  segmentGap = 2,
  barWidth = 62,
  height = 150,
  className,
}: StackedBarsProps) {
  const [pick, setPick] = useState<Pick>(null);
  const [legend, setLegend] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);

  const totals = rows.map((r) => series.reduce((s, k) => s + (r.values[k.key] ?? 0), 0));
  const max = Math.max(...totals);
  const lit = pick?.series ?? legend;

  const readout = (() => {
    if (pick) {
      const r = rows[pick.row];
      const s = series[pick.series];
      const v = r.values[s.key] ?? 0;
      return { title: `${s.label} · ${r.label}`, value: v.toLocaleString("en-US"), note: `${Math.round((v / totals[pick.row]) * 100)}% of month` };
    }
    if (legend !== null) {
      const s = series[legend];
      const sum = rows.reduce((a, r) => a + (r.values[s.key] ?? 0), 0);
      return { title: `${s.label} · all months`, value: sum.toLocaleString("en-US"), note: `${Math.round((sum / totals.reduce((a, b) => a + b, 0)) * 100)}% of visits` };
    }
    const sum = totals.reduce((a, b) => a + b, 0);
    return { title: `Visits · ${rows[0].label}–${rows[rows.length - 1].label}`, value: sum.toLocaleString("en-US"), note: `${series.length} sources` };
  })();

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const cur = pick ?? { row: rows.length - 1, series: 0 };
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    let next: Pick = null;
    if (e.key === fwd) next = { ...cur, row: Math.min(rows.length - 1, cur.row + 1) };
    else if (e.key === back) next = { ...cur, row: Math.max(0, cur.row - 1) };
    else if (e.key === "ArrowUp") next = { ...cur, series: Math.min(series.length - 1, cur.series + 1) };
    else if (e.key === "ArrowDown") next = { ...cur, series: Math.max(0, cur.series - 1) };
    else if (e.key === "Escape") return setPick(null);
    if (!next) return;
    e.preventDefault();
    setPick(next);
  };

  return (
    <div className={cn("w-full max-w-md", className)}>
      <div className="mb-3 flex items-end gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs text-muted-foreground">{readout.title}</div>
          <div dir="ltr" className="text-start text-lg font-semibold tabular-nums">{readout.value}</div>
        </div>
        <span className="ms-auto text-[11px] text-muted-foreground">{readout.note}</span>
      </div>

      <div
        role="img"
        tabIndex={0}
        aria-label={`Stacked bars of visits by source and month. ${readout.title}: ${readout.value}, ${readout.note}. Use arrow keys to explore.`}
        className="flex items-end rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ height }}
        onKeyDown={onKey}
        onFocus={() => {
          setFocused(true);
          setPick({ row: rows.length - 1, series: 0 });
        }}
        onBlur={() => {
          setFocused(false);
          setPick(null);
        }}
        onPointerLeave={() => !focused && setPick(null)}
      >
        {rows.map((r, ri) => {
          const scale = normalized ? 1 : totals[ri] / max;
          return (
            <div key={r.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <motion.div
                className="flex flex-col-reverse overflow-hidden"
                style={{ width: `${barWidth}%`, borderRadius: corner, gap: segmentGap }}
                initial={false}
                animate={{ height: Math.max(4, scale * (height - 20)) }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
              >
                {series.map((s, si) => {
                  const v = r.values[s.key] ?? 0;
                  const here = pick?.row === ri && pick.series === si;
                  const dim = lit !== null && lit !== si;
                  return (
                    <motion.div
                      key={s.key}
                      className="w-full shrink-0 cursor-pointer"
                      style={{ background: s.color, borderRadius: Math.max(0, corner / 3), flexBasis: 0 }}
                      initial={false}
                      animate={{ flexGrow: v, opacity: dim ? 0.25 : 1, filter: here ? "brightness(1.12)" : "brightness(1)" }}
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      onPointerEnter={() => setPick({ row: ri, series: si })}
                    />
                  );
                })}
              </motion.div>
              <span className={cn("text-[10px] leading-none", pick?.row === ri ? "font-medium text-foreground" : "text-muted-foreground")}>{r.label}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-1">
        {series.map((s, si) => (
          <button
            key={s.key}
            type="button"
            onPointerEnter={() => setLegend(si)}
            onPointerLeave={() => setLegend(null)}
            onFocus={() => setLegend(si)}
            onBlur={() => setLegend(null)}
            className={cn(
              "flex h-10 items-center gap-1.5 rounded-md px-2 text-[11px] outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
              lit !== null && lit !== si ? "text-muted-foreground/60" : "text-muted-foreground",
            )}
          >
            <span className="size-2 rounded-[3px]" style={{ background: s.color }} />
            {s.label}
          </button>
        ))}
      </div>
      <span className="sr-only" aria-live="polite">
        {focused ? `${readout.title}: ${readout.value}, ${readout.note}` : ""}
      </span>
    </div>
  );
}
