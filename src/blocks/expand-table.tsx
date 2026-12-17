// Expand table: invoices in a compact table. Each row opens downward into
// its lines (quantity, price, amount). The panel is a grid row that springs
// between 0fr and 1fr, so it can collapse inside a table cell. The Total
// header cycles descending, ascending and off, and the rows glide to their
// new order. Amounts stay left-to-right. The expander is a button with
// aria-expanded; the lines sit in a region labelled by the invoice number.

import { Fragment, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type InvoiceLine = { sku: string; name: string; qty: number; price: number };
export type InvoiceRow = { id: string; customer: string; status: "open" | "paid" | "overdue"; lines: InvoiceLine[] };

export type ExpandTableProps = {
  rows?: InvoiceRow[];
  /** How lively a row opens and the sort settles, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const SAMPLE: InvoiceRow[] = [
  {
    id: "INV-2041",
    customer: "Harbor Lofts",
    status: "open",
    lines: [
      { sku: "GB-125", name: "Gypsum board 12.5 mm", qty: 80, price: 14.5 },
      { sku: "ST-60", name: "Stud 60 mm", qty: 40, price: 6.2 },
      { sku: "JN-90", name: "Joint compound", qty: 12, price: 18 },
    ],
  },
  {
    id: "INV-2038",
    customer: "Westbrook Builders",
    status: "paid",
    lines: [
      { sku: "CT-6060", name: "Ceiling tile 60×60", qty: 24, price: 9.4 },
      { sku: "GR-T24", name: "T-grid 24 mm", qty: 16, price: 11 },
    ],
  },
  {
    id: "INV-2033",
    customer: "Linden Street",
    status: "overdue",
    lines: [
      { sku: "GB-15", name: "Gypsum board 15 mm", qty: 36, price: 17.8 },
      { sku: "SC-25", name: "Drywall screws 25 mm", qty: 8, price: 7.5 },
      { sku: "TP-50", name: "Paper tape", qty: 10, price: 3.4 },
    ],
  },
  {
    id: "INV-2029",
    customer: "Northline Metals",
    status: "open",
    lines: [
      { sku: "AN-90", name: "Angle bead 90", qty: 50, price: 2.15 },
      { sku: "IN-100", name: "Insulation roll", qty: 18, price: 22 },
    ],
  },
];

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const totalOf = (row: InvoiceRow) => row.lines.reduce((sum, line) => sum + line.qty * line.price, 0);

const STATUS: Record<InvoiceRow["status"], string> = {
  open: "bg-muted text-foreground",
  paid: "bg-success/15 text-success",
  overdue: "bg-destructive/15 text-destructive",
};

export function ExpandTable({ rows = SAMPLE, bounce = 24, className }: ExpandTableProps) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<"off" | "asc" | "desc">("off");
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 380, damping: Math.max(18, 34 - bounce * 0.14) };
  const ordered = useMemo(() => {
    const copy = rows.map((row) => ({ ...row, total: totalOf(row) }));
    if (sort === "asc") copy.sort((a, b) => a.total - b.total);
    if (sort === "desc") copy.sort((a, b) => b.total - a.total);
    return copy;
  }, [rows, sort]);
  const cycle = () => setSort((s) => (s === "off" ? "desc" : s === "desc" ? "asc" : "off"));

  return (
    <div className={cn("w-full overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b text-start text-xs text-muted-foreground">
            <th className="w-10 px-2 py-2" />
            <th className="px-2 py-2 text-start font-medium">Invoice</th>
            <th className="px-2 py-2 text-start font-medium">Customer</th>
            <th className="px-2 py-2 text-start font-medium">Status</th>
            <th className="px-3 py-2 text-end font-medium">
              <button type="button" onClick={cycle} aria-sort={sort === "off" ? "none" : sort === "asc" ? "ascending" : "descending"} className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                Total
                <span aria-hidden className="text-[10px]">{sort === "asc" ? "↑" : sort === "desc" ? "↓" : "↕"}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((row) => {
            const on = open === row.id;
            return (
              <Fragment key={row.id}>
                <tr className="border-b last:border-0">
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      aria-expanded={on}
                      aria-controls={`lines-${row.id}`}
                      aria-label={`${on ? "Hide" : "Show"} lines for ${row.id}`}
                      onClick={() => setOpen(on ? null : row.id)}
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <ChevronRight className={cn("size-4 transition-transform", on && "rotate-90")} />
                    </button>
                  </td>
                  <td className="px-2 py-2 font-medium tabular-nums">{row.id}</td>
                  <td className="px-2 py-2">{row.customer}</td>
                  <td className="px-2 py-2">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", STATUS[row.status])}>{row.status}</span>
                  </td>
                  <td className="px-3 py-2 text-end font-medium tabular-nums" dir="ltr">{money(row.total)}</td>
                </tr>
                <tr>
                  <td colSpan={5} className="p-0">
                    <motion.div
                      id={`lines-${row.id}`}
                      role="region"
                      aria-label={`Lines for ${row.id}`}
                      aria-hidden={!on}
                      initial={false}
                      animate={{ gridTemplateRows: on ? "1fr" : "0fr" }}
                      transition={spring}
                      className="grid"
                    >
                      <div className="min-h-0 overflow-hidden">
                        <ul className="mx-3 mb-3 flex flex-col gap-1 rounded-xl bg-muted/50 px-3 py-2">
                          {row.lines.map((line) => (
                            <li key={line.sku} className="flex items-baseline justify-between gap-3 text-xs">
                              <span className="min-w-0 truncate">{line.name}</span>
                              <span className="shrink-0 text-muted-foreground tabular-nums" dir="ltr">
                                {line.qty} × {money(line.price)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
