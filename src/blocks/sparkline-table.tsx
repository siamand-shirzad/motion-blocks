// Sparkline table: a compact metric table with inline SVG sparklines, sortable
// current/change columns, and smooth layout reordering when the sort changes.
//
// Accessibility: semantic table headers with aria-sort, real sort buttons,
// tabular numerals, and explicit + / - delta text alongside colour.

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp } from "lucide-react";

import { cn } from "@/lib/cn";

export type SparklineRow = {
  id: string;
  name: string;
  unit: string;
  value: number;
  delta: number;
  series: number[];
};

export type SparklineTableProps = {
  /** Sort rows with a spring glide. */
  bounce?: number;
  /** Show filled area beneath each sparkline. */
  fillArea?: boolean;
  className?: string;
};

const ROWS: SparklineRow[] = [
  { id: "mrr", name: "Net MRR", unit: "$k", value: 148.4, delta: 12.4, series: [112, 118, 121, 129, 134, 141, 148.4] },
  { id: "active", name: "Active teams", unit: "", value: 642, delta: 8.1, series: [560, 574, 588, 601, 618, 629, 642] },
  { id: "latency", name: "API p95", unit: "ms", value: 118, delta: -14.2, series: [152, 148, 142, 139, 131, 124, 118] },
  { id: "churn", name: "Logo churn", unit: "%", value: 1.8, delta: -0.4, series: [2.4, 2.3, 2.2, 2.1, 2.0, 1.9, 1.8] },
];

type SortKey = "value" | "delta";

function Spark({ values, positive, fill }: { values: number[]; positive: boolean; fill: boolean }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 68;
  const h = 22;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 4) + 2;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = `M ${pts.join(" L ")}`;
  const area = `${line} L ${(w - 2).toFixed(1)},${h} L 2,${h} Z`;
  const tone = positive ? "text-success" : "text-primary";

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={cn("overflow-visible", tone)}>
      {fill && <path d={area} fill="currentColor" opacity={0.12} />}
      <path d={line} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SparklineTable({ bounce = 28, fillArea = true, className }: SparklineTableProps) {
  const reduced = useReducedMotion();
  const [sortBy, setSortBy] = useState<SortKey>("delta");
  const [dir, setDir] = useState<"desc" | "asc">("desc");
  const [selected, setSelected] = useState<string>("mrr");

  const rows = useMemo(() => {
    const copy = [...ROWS];
    copy.sort((a, b) => {
      const diff = a[sortBy] - b[sortBy];
      return dir === "desc" ? -diff : diff;
    });
    return copy;
  }, [sortBy, dir]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) setDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortBy(key);
      setDir("desc");
    }
  };

  const transition = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 360 + bounce * 2, damping: Math.round(32 - bounce * 0.14) };

  return (
    <div className={cn("w-full max-w-md overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <table className="w-full border-collapse text-start text-xs">
        <thead>
          <tr className="border-b bg-muted/40 text-muted-foreground">
            <th scope="col" className="px-3.5 py-2.5 text-start font-medium">Metric</th>
            <th scope="col" className="px-2 py-2.5 text-start font-medium">7d trend</th>
            <th scope="col" aria-sort={sortBy === "value" ? (dir === "asc" ? "ascending" : "descending") : "none"} className="px-2 py-2.5 text-end font-medium">
              <button
                type="button"
                onClick={() => toggleSort("value")}
                className="inline-flex items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                Now
                {sortBy === "value" && (dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
              </button>
            </th>
            <th scope="col" aria-sort={sortBy === "delta" ? (dir === "asc" ? "ascending" : "descending") : "none"} className="px-3.5 py-2.5 text-end font-medium">
              <button
                type="button"
                onClick={() => toggleSort("delta")}
                className="inline-flex items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                7d
                {sortBy === "delta" && (dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
              </button>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => {
            const active = selected === row.id;
            const formatted = row.unit === "$k" ? `$${row.value.toFixed(1)}k` : `${row.value}${row.unit}`;
            const deltaText = `${row.delta > 0 ? "+" : ""}${row.delta.toFixed(1)}%`;
            return (
              <motion.tr
                key={row.id}
                layout={!reduced}
                transition={transition}
                onClick={() => setSelected(row.id)}
                className={cn("cursor-pointer transition-colors", active ? "bg-accent/50" : "hover:bg-muted/40")}
              >
                <td className="px-3.5 py-2.5 font-medium text-foreground">{row.name}</td>
                <td className="px-2 py-2.5">
                  <Spark values={row.series} positive={row.delta > 0} fill={fillArea} />
                </td>
                <td className="px-2 py-2.5 text-end font-medium tabular-nums" dir="ltr">{formatted}</td>
                <td className="px-3.5 py-2.5 text-end tabular-nums" dir="ltr">
                  <span className={cn("inline-flex rounded-full px-1.5 py-0.5 text-[11px] font-medium", row.delta > 0 ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>
                    {deltaText}
                  </span>
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
