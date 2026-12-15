// Aging buckets: receivables aging at a glance. One stacked bar splits what
// customers owe into Current, 1–30, 31–60, 61–90 and 90+ days overdue, with a
// row per bucket underneath (invoice count, amount, share). Bar and rows are
// linked: hover or focus either one and the other lights up while the rest
// dims, and a floating readout follows the bar segment. Click (or Enter) a
// bucket to expand its biggest debtors.
//
// The bar grows in on mount with staggered springs. Colours run from calm to
// alarming using theme tokens, and each row also carries a label, so colour is
// never the only signal. Amounts are dir="ltr".

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type AgingDebtor = { name: string; amount: number; invoices: number };
export type AgingBucket = { key: string; label: string; hint: string; debtors: AgingDebtor[] };

export type AgingBucketsProps = {
  buckets?: AgingBucket[];
  currency?: string;
  /** Height of the stacked bar in px. */
  barHeight?: number;
  /** Gap between bar segments in px. */
  gap?: number;
  onSelect?: (key: string | null) => void;
  className?: string;
};

const BUCKETS: AgingBucket[] = [
  { key: "current", label: "Current", hint: "Not yet due", debtors: [{ name: "Halden & Moore", amount: 18400, invoices: 3 }, { name: "Brightside Fit-out", amount: 9250, invoices: 2 }, { name: "Orchard Homes", amount: 6100, invoices: 1 }] },
  { key: "d30", label: "1–30 days", hint: "Slightly overdue", debtors: [{ name: "Calder Construction", amount: 11800, invoices: 2 }, { name: "Marlow Interiors", amount: 4300, invoices: 2 }] },
  { key: "d60", label: "31–60 days", hint: "Chase this week", debtors: [{ name: "Vale Property Group", amount: 7900, invoices: 1 }, { name: "Kestrel Joinery", amount: 2650, invoices: 1 }] },
  { key: "d90", label: "61–90 days", hint: "Escalate", debtors: [{ name: "Ridgeway Builders", amount: 5200, invoices: 2 }] },
  { key: "d90p", label: "90+ days", hint: "At risk", debtors: [{ name: "Tanner & Sons", amount: 3350, invoices: 1 }, { name: "Eastgate Lofts", amount: 1800, invoices: 1 }] },
];

const TONES = ["bg-success", "bg-chart-2", "bg-warning", "bg-chart-5", "bg-destructive"];

export function AgingBuckets({ buckets = BUCKETS, currency = "USD", barHeight = 28, gap = 3, onSelect, className }: AgingBucketsProps) {
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  const data = useMemo(() => {
    const rows = buckets.map((b, i) => ({ ...b, tone: TONES[Math.min(i, TONES.length - 1)], amount: b.debtors.reduce((a, d) => a + d.amount, 0), count: b.debtors.reduce((a, d) => a + d.invoices, 0) }));
    const total = rows.reduce((a, r) => a + r.amount, 0);
    return { rows, total };
  }, [buckets]);
  const dim = (key: string) => hover !== null && hover !== key;
  const overdue = data.rows.slice(1).reduce((a, r) => a + r.amount, 0);

  return (
    <div className={cn("w-full max-w-xl rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">Total receivables</p>
          <p dir="ltr" className="text-2xl font-semibold tabular-nums">{fmt(data.total)}</p>
        </div>
        <div className="text-end">
          <p className="text-xs text-muted-foreground">Overdue</p>
          <p dir="ltr" className="text-sm font-semibold tabular-nums text-destructive">
            {fmt(overdue)} <span className="font-normal text-muted-foreground">({data.total ? Math.round((overdue / data.total) * 100) : 0}%)</span>
          </p>
        </div>
      </div>

      <div dir="ltr" className="relative mt-4 flex w-full" style={{ height: barHeight, gap }} role="group" aria-label="Receivables by age">
        {data.rows.map((r, i) => {
          const share = data.total ? r.amount / data.total : 0;
          return (
            <motion.button
              key={r.key}
              type="button"
              aria-label={`${r.label}: ${fmt(r.amount)}, ${Math.round(share * 100)} percent`}
              onPointerEnter={() => setHover(r.key)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(r.key)}
              onBlur={() => setHover(null)}
              onClick={() => {
                const next = open === r.key ? null : r.key;
                setOpen(next);
                onSelect?.(next);
              }}
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: dim(r.key) ? 0.35 : 1, scaleY: hover === r.key ? 1.12 : 1 }}
              transition={{ scaleX: { type: "spring", stiffness: 180, damping: 22, delay: i * 0.06 }, default: { type: "spring", stiffness: 500, damping: 34 } }}
              style={{ flexGrow: Math.max(share, 0.01) * 100, flexBasis: 0, originX: 0 }}
              className={cn("relative min-w-1.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", r.tone)}
            />
          );
        })}
        <AnimatePresence>
          {hover && (() => {
            const idx = data.rows.findIndex((r) => r.key === hover);
            const r = data.rows[idx];
            const before = data.rows.slice(0, idx).reduce((a, x) => a + x.amount, 0);
            const centre = data.total ? ((before + r.amount / 2) / data.total) * 100 : 0;
            return (
              <motion.div
                key="tip"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0, left: `${Math.min(86, Math.max(14, centre))}%` }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ type: "spring", stiffness: 500, damping: 34 }}
                className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-raised"
              >
                <span className="font-medium">{r.label}</span> <span className="tabular-nums text-muted-foreground">{fmt(r.amount)} · {r.count} inv.</span>
              </motion.div>
            );
          })()}
        </AnimatePresence>
      </div>

      <ul className="mt-4 grid gap-1">
        {data.rows.map((r) => {
          const share = data.total ? (r.amount / data.total) * 100 : 0;
          const expanded = open === r.key;
          return (
            <motion.li key={r.key} animate={{ opacity: dim(r.key) ? 0.45 : 1 }} className="rounded-xl" onPointerEnter={() => setHover(r.key)} onPointerLeave={() => setHover(null)}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => {
                  const next = expanded ? null : r.key;
                  setOpen(next);
                  onSelect?.(next);
                }}
                onFocus={() => setHover(r.key)}
                onBlur={() => setHover(null)}
                className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 text-start outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", hover === r.key && "bg-muted")}
              >
                <span className={cn("size-2.5 shrink-0 rounded-full", r.tone)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight">{r.label}</span>
                  <span className="block text-[11px] leading-tight text-muted-foreground">{r.hint} · {r.count} invoice{r.count === 1 ? "" : "s"}</span>
                </span>
                <span dir="ltr" className="text-end text-sm tabular-nums">
                  <span className="block font-semibold">{fmt(r.amount)}</span>
                  <span className="block text-[11px] text-muted-foreground">{share.toFixed(0)}%</span>
                </span>
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />
              </button>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.ul
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 38 }}
                    className="overflow-hidden"
                  >
                    {[...r.debtors].sort((a, b) => b.amount - a.amount).map((d) => (
                      <li key={d.name} className="flex items-center gap-3 py-1.5 ps-8 pe-2.5 text-sm">
                        <span className="min-w-0 flex-1 truncate">{d.name}</span>
                        <span className="text-xs text-muted-foreground">{d.invoices} inv.</span>
                        <span dir="ltr" className="w-20 text-end tabular-nums">{fmt(d.amount)}</span>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
