// Activity heatmap: a year of days as a week-by-week grid, one column per week,
// with month labels across the top and a Less / More legend. Cell colour steps
// through five intensity levels mixed from the theme's primary colour. Hover or
// focus a cell for a tooltip with the exact date and count; the tooltip follows
// the cell with a spring. The grid fades in column by column.
//
// Keyboard: the grid is one tab stop (roving tabindex); arrow keys move between
// days and weeks, Home / End jump to the first / last day. The grid always
// reads left to right (it is a calendar of time, so it stays dir="ltr").

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type HeatmapDay = { date: string; count: number };

export type ActivityHeatmapProps = {
  /** One entry per active day; missing days count as zero. */
  data?: HeatmapDay[];
  /** Last day shown. Defaults to today. */
  endDate?: Date;
  /** How many weeks to show. */
  weeks?: number;
  /** Week starts on Monday (true) or Sunday (false). */
  mondayFirst?: boolean;
  /** Noun for the tooltip, e.g. "orders". */
  unit?: string;
  /** Cell size in px. */
  cell?: number;
  className?: string;
};

const GAP = 3;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const LEVEL_MIX = [0, 28, 50, 75, 100];
const fill = (level: number) => (level === 0 ? "var(--muted)" : `color-mix(in oklch, var(--primary) ${LEVEL_MIX[level]}%, var(--muted))`);

export function ActivityHeatmap({ data = [], endDate, weeks = 53, mondayFirst = true, unit = "contributions", cell = 12, className }: ActivityHeatmapProps) {
  const [active, setActive] = useState<{ w: number; d: number } | null>(null);
  const [focus, setFocus] = useState<{ w: number; d: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  const { columns, months, max, total } = useMemo(() => {
    const counts = new Map(data.map((x) => [x.date, x.count]));
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(0, 0, 0, 0);
    const lastRow = (end.getDay() - (mondayFirst ? 1 : 0) + 7) % 7;
    const start = new Date(end);
    start.setDate(end.getDate() - lastRow - (weeks - 1) * 7);
    let max = 0;
    let total = 0;
    const columns = Array.from({ length: weeks }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const date = new Date(start);
        date.setDate(start.getDate() + w * 7 + d);
        if (date > end) return null;
        const count = counts.get(iso(date)) ?? 0;
        max = Math.max(max, count);
        total += count;
        return { date, count };
      }),
    );
    const months: { w: number; label: string }[] = [];
    columns.forEach((col, w) => {
      const head = col[0];
      if (!head) return;
      const prev = columns[w - 1]?.[0];
      const changed = !prev || prev.date.getMonth() !== head.date.getMonth();
      // Skip a label that would crowd the previous one.
      if (changed && (months.length === 0 || w - months[months.length - 1].w >= 3))
        months.push({ w, label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(head.date) });
    });
    return { columns, months, max, total };
  }, [data, endDate, weeks, mondayFirst]);

  const level = (n: number) => (n <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((n / Math.max(1, max)) * 4))));
  const pitch = cell + GAP;
  const labels = mondayFirst ? ["Mon", "", "Wed", "", "Fri", "", ""] : ["", "Mon", "", "Wed", "", "Fri", ""];
  const current = focus ?? { w: columns.length - 1, d: 0 };
  const tip = active && columns[active.w]?.[active.d];

  const move = (dw: number, dd: number) => {
    let w = current.w + dw;
    let d = current.d + dd;
    w = Math.max(0, Math.min(columns.length - 1, w));
    d = Math.max(0, Math.min(6, d));
    while (!columns[w][d] && d > 0) d--;
    setFocus({ w, d });
    setActive({ w, d });
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-cell="${w}-${d}"]`)?.focus());
  };

  return (
    <div className={cn("inline-block max-w-full rounded-xl border bg-card p-3 shadow-card", className)}>
      <div className="mb-2 flex items-baseline justify-between gap-4 px-0.5">
        <p className="text-sm font-semibold tabular-nums">{total.toLocaleString("en-US")} <span className="font-normal text-muted-foreground">{unit} in the last year</span></p>
      </div>
      <div dir="ltr" className="overflow-x-auto pb-1">
        <div className="relative" style={{ paddingLeft: 28, paddingTop: 18, width: weeks * pitch + 28 }}>
          {months.map((m) => (
            <span key={m.w} className="absolute top-0 text-[10px] text-muted-foreground" style={{ left: 28 + m.w * pitch }}>{m.label}</span>
          ))}
          {labels.map((l, i) => (
            <span key={i} className="absolute left-0 text-[10px] leading-none text-muted-foreground" style={{ top: 18 + i * pitch + (cell - 10) / 2 }}>{l}</span>
          ))}
          <div
            ref={grid}
            role="grid"
            aria-label={`Activity over the last year, ${total} ${unit}`}
            className="flex"
            style={{ gap: GAP }}
            onKeyDown={(e) => {
              const k: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
              if (e.key in k) (e.preventDefault(), move(...k[e.key]));
              else if (e.key === "Home") (e.preventDefault(), (setFocus({ w: 0, d: 0 }), setActive({ w: 0, d: 0 })));
              else if (e.key === "End") {
                e.preventDefault();
                move(columns.length, 6);
              }
            }}
            onMouseLeave={() => setActive(null)}
          >
            {columns.map((col, w) => (
              <motion.div
                key={w}
                role="row"
                className="flex flex-col"
                style={{ gap: GAP }}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(w, 60) * 0.008, duration: 0.3 }}
              >
                {col.map((c, d) =>
                  c ? (
                    <button
                      key={d}
                      type="button"
                      role="gridcell"
                      data-cell={`${w}-${d}`}
                      tabIndex={current.w === w && current.d === d ? 0 : -1}
                      aria-label={`${c.count} ${unit} on ${new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(c.date)}`}
                      onMouseEnter={() => setActive({ w, d })}
                      onFocus={() => {
                        setFocus({ w, d });
                        setActive({ w, d });
                      }}
                      onBlur={() => setActive(null)}
                      className="rounded-[3px] outline-none transition-transform duration-100 hover:scale-125 focus-visible:scale-125 focus-visible:ring-[3px] focus-visible:ring-ring/60"
                      style={{ width: cell, height: cell, background: fill(level(c.count)) }}
                    />
                  ) : (
                    <span key={d} style={{ width: cell, height: cell }} />
                  ),
                )}
              </motion.div>
            ))}
            <AnimatePresence>
              {tip && active && (
                <motion.div
                  key="tip"
                  role="tooltip"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1, left: active.w * pitch + cell / 2, top: active.d * pitch - 6 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 600, damping: 38, opacity: { duration: 0.12 } }}
                  className="pointer-events-none absolute z-10 w-max -translate-x-1/2 -translate-y-full rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] text-background shadow-raised"
                  style={{ marginLeft: 28, marginTop: 18 }}
                >
                  <span className="font-semibold tabular-nums">{tip.count} {unit}</span>
                  <span className="opacity-70"> · {new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(tip.date)}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div dir="ltr" className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
        Less
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="rounded-[3px]" style={{ width: cell, height: cell, background: fill(l) }} />
        ))}
        More
      </div>
    </div>
  );
}
