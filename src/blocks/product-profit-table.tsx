// Product profit table: a sortable profit report. Press a column header to sort
// by it (press again to flip the direction); the rows glide to their new
// places. Each row shows units, revenue, cost, profit, a margin bar with a tick
// at your target margin (bars under target turn amber, negative ones red) and a
// 12-week sparkline of profit that draws itself in. A totals row sums the
// visible products.
//
// Headers are real buttons with aria-sort; margin is also written as a number
// so the bar is never the only signal. Table scrolls horizontally on narrow
// containers instead of squashing. Numbers are tabular and dir="ltr".

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type ProfitRow = { id: string; name: string; sku: string; units: number; revenue: number; cost: number; trend: number[] };

export type ProductProfitTableProps = {
  rows?: ProfitRow[];
  currency?: string;
  /** Margin (percent) the tick marks; bars below it turn amber. */
  targetMargin?: number;
  sparkHeight?: number;
  className?: string;
};

const ROWS: ProfitRow[] = [
  { id: "1", name: "Gypsum board 12.5 mm", sku: "GB-12", units: 5120, revenue: 50176, cost: 35328, trend: [8, 9, 9, 11, 10, 12, 13, 12, 14, 15, 14, 16] },
  { id: "2", name: "Fire-rated board 15 mm", sku: "GB-15", units: 1480, revenue: 21460, cost: 15096, trend: [5, 5, 6, 6, 7, 6, 8, 8, 9, 8, 9, 9] },
  { id: "3", name: "Steel stud 70 mm", sku: "ST-70", units: 8300, revenue: 28220, cost: 21165, trend: [6, 7, 6, 7, 8, 7, 7, 8, 7, 6, 7, 7] },
  { id: "4", name: "Ceiling main tee 3.6 m", sku: "TR-24", units: 2650, revenue: 5697, cost: 4107, trend: [3, 2, 3, 3, 4, 3, 4, 4, 3, 4, 5, 4] },
  { id: "5", name: "Mineral fibre tile", sku: "TL-60", units: 640, revenue: 17920, cost: 12480, trend: [4, 5, 5, 4, 6, 6, 5, 7, 7, 8, 7, 8] },
  { id: "6", name: "Joint compound 20 kg", sku: "JC-20", units: 920, revenue: 11040, cost: 11776, trend: [3, 2, 2, 1, 1, 0, -1, -1, 0, -1, -2, -2] },
  { id: "7", name: "Drywall screws (1000)", sku: "SC-25", units: 700, revenue: 4830, cost: 3640, trend: [2, 2, 3, 2, 3, 3, 2, 3, 3, 3, 2, 3] },
];

type Key = "name" | "units" | "revenue" | "cost" | "profit" | "margin";

function Spark({ data, height, tone }: { data: number[]; height: number; tone: string }) {
  const w = 84;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, height - 3 - ((v - min) / span) * (height - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} className={tone} aria-hidden>
      <motion.path d={d} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: "easeOut" }} />
      <motion.circle cx={last[0]} cy={last[1]} r={2.5} fill="currentColor" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.7, type: "spring", stiffness: 500, damping: 18 }} />
    </svg>
  );
}

export function ProductProfitTable({ rows = ROWS, currency = "GBP", targetMargin = 30, sparkHeight = 28, className }: ProductProfitTableProps) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "profit", dir: -1 });
  const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  const nf = new Intl.NumberFormat("en-US");

  const data = useMemo(() => {
    const list = rows.map((r) => {
      const profit = r.revenue - r.cost;
      return { ...r, profit, margin: r.revenue ? (profit / r.revenue) * 100 : 0 };
    });
    list.sort((a, b) => (sort.key === "name" ? a.name.localeCompare(b.name) : a[sort.key] - b[sort.key]) * sort.dir);
    return list;
  }, [rows, sort]);
  const tot = data.reduce((a, r) => ({ units: a.units + r.units, revenue: a.revenue + r.revenue, cost: a.cost + r.cost }), { units: 0, revenue: 0, cost: 0 });
  const totProfit = tot.revenue - tot.cost;
  const maxMargin = Math.max(60, ...data.map((r) => r.margin));
  const minMargin = Math.min(0, ...data.map((r) => r.margin));
  const range = maxMargin - minMargin;

  const head = (key: Key, label: string, align: "start" | "end" = "end") => {
    const active = sort.key === key;
    return (
      <th scope="col" aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("px-3 py-1.5 font-medium", align === "end" ? "text-end" : "text-start")}>
        <button type="button" onClick={() => setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "name" ? 1 : -1 }))} className={cn("inline-flex h-9 items-center gap-1 rounded-md px-1.5 text-[11px] uppercase tracking-wide outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50", active ? "text-foreground" : "text-muted-foreground")}>
          {label}
          {active ? (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ChevronsUpDown className="size-3 opacity-50" />}
        </button>
      </th>
    );
  };

  return (
    <div className={cn("w-full overflow-x-auto rounded-2xl border bg-card shadow-card", className)}>
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <caption className="sr-only">Profit by product</caption>
        <thead>
          <tr className="border-b">
            {head("name", "Product", "start")}
            {head("units", "Units")}
            {head("revenue", "Revenue")}
            {head("cost", "Cost")}
            {head("profit", "Profit")}
            {head("margin", "Margin")}
            <th scope="col" className="px-3 py-1.5 text-start text-[11px] font-medium uppercase tracking-wide text-muted-foreground">12 weeks</th>
          </tr>
        </thead>
        <motion.tbody layout>
          {data.map((r) => {
            const bad = r.margin < 0;
            const under = r.margin < targetMargin;
            const tone = bad ? "bg-destructive" : under ? "bg-warning" : "bg-success";
            const text = bad ? "text-destructive" : under ? "text-warning" : "text-success";
            return (
              <motion.tr key={r.id} layout transition={{ type: "spring", stiffness: 500, damping: 40 }} className="border-b transition-colors last:border-0 hover:bg-muted/50">
                <td className="px-3 py-2.5"><span className="block font-medium leading-tight">{r.name}</span><span className="text-[11px] text-muted-foreground">{r.sku}</span></td>
                <td dir="ltr" className="px-3 text-end tabular-nums text-muted-foreground">{nf.format(r.units)}</td>
                <td dir="ltr" className="px-3 text-end tabular-nums">{money(r.revenue)}</td>
                <td dir="ltr" className="px-3 text-end tabular-nums text-muted-foreground">{money(r.cost)}</td>
                <td dir="ltr" className={cn("px-3 text-end font-semibold tabular-nums", bad && "text-destructive")}>{money(r.profit)}</td>
                <td className="px-3">
                  <div dir="ltr" className="flex items-center justify-end gap-2">
                    <div className="relative h-2 w-24 overflow-hidden rounded-full bg-muted">
                      <motion.div className={cn("absolute inset-y-0 rounded-full", tone)} initial={false} animate={{ left: `${((Math.min(0, r.margin) - minMargin) / range) * 100}%`, width: `${(Math.abs(r.margin) / range) * 100}%` }} transition={{ type: "spring", stiffness: 200, damping: 28 }} />
                      <span className="absolute inset-y-0 w-0.5 bg-foreground/60" style={{ left: `${((targetMargin - minMargin) / range) * 100}%` }} />
                    </div>
                    <span className={cn("w-12 text-end text-xs font-semibold tabular-nums", text)}>{r.margin.toFixed(1)}%</span>
                  </div>
                </td>
                <td className="px-3"><Spark data={r.trend} height={sparkHeight} tone={text} /></td>
              </motion.tr>
            );
          })}
        </motion.tbody>
        <tfoot>
          <tr className="border-t bg-muted/40 text-sm font-semibold">
            <th scope="row" className="px-3 py-2.5 text-start">Total</th>
            <td dir="ltr" className="px-3 text-end tabular-nums">{nf.format(tot.units)}</td>
            <td dir="ltr" className="px-3 text-end tabular-nums">{money(tot.revenue)}</td>
            <td dir="ltr" className="px-3 text-end tabular-nums">{money(tot.cost)}</td>
            <td dir="ltr" className="px-3 text-end tabular-nums">{money(totProfit)}</td>
            <td dir="ltr" className="px-3 text-end tabular-nums">{tot.revenue ? ((totProfit / tot.revenue) * 100).toFixed(1) : "0.0"}%</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
