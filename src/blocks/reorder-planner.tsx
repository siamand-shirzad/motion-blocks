// Reorder planner: suggested purchases grouped by supplier. Each row shows
// what is on hand against the reorder level, a suggested order quantity (enough
// to reach the target stock, rounded up to the supplier's pack size) and a
// stepper to change it a pack at a time. Untick a row to leave it out. Every
// supplier card keeps its own live total, and "Create order" turns the card into
// a confirmed purchase order (press again to reopen it).
//
// Steppers are real buttons with labels and at least 40px targets; the quantity
// is also an editable number field. Money is dir="ltr". Totals roll with a
// small spring and respect reduced motion.

import { useEffect, useMemo, useState } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { CircleCheck, Minus, Plus, ShoppingCart, Truck } from "lucide-react";

import { cn } from "@/lib/cn";

export type ReorderItem = { id: string; name: string; sku: string; supplier: string; onHand: number; reorderLevel: number; target: number; pack: number; unitCost: number };

export type ReorderPlannerProps = {
  items?: ReorderItem[];
  currency?: string;
  onOrder?: (supplier: string, lines: { id: string; qty: number }[]) => void;
  className?: string;
};

const ITEMS: ReorderItem[] = [
  { id: "1", name: "Gypsum board 12.5 mm", sku: "GB-12", supplier: "Eastern Gypsum Ltd", onHand: 120, reorderLevel: 150, target: 600, pack: 40, unitCost: 6.9 },
  { id: "2", name: "Fire-rated board 15 mm", sku: "GB-15", supplier: "Eastern Gypsum Ltd", onHand: 60, reorderLevel: 80, target: 240, pack: 40, unitCost: 10.2 },
  { id: "3", name: "Ceiling main tee 3.6 m", sku: "TR-24", supplier: "Gridline Systems", onHand: 35, reorderLevel: 60, target: 240, pack: 20, unitCost: 1.55 },
  { id: "4", name: "Cross tee 1.2 m", sku: "TR-12", supplier: "Gridline Systems", onHand: 80, reorderLevel: 120, target: 400, pack: 50, unitCost: 0.82 },
  { id: "5", name: "Mineral fibre tile 600 × 600", sku: "TL-60", supplier: "Gridline Systems", onHand: 4, reorderLevel: 20, target: 80, pack: 8, unitCost: 19.5 },
  { id: "6", name: "Joint compound 20 kg", sku: "JC-20", supplier: "Plaster & Co", onHand: 18, reorderLevel: 30, target: 90, pack: 6, unitCost: 8.4 },
];

const suggest = (i: ReorderItem) => Math.max(i.pack, Math.ceil((i.target - i.onHand) / i.pack) * i.pack);

function Roll({ value, fmt }: { value: number; fmt: (n: number) => string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => fmt(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { type: "spring", stiffness: 260, damping: 30 });
    return () => c.stop();
  }, [value, reduce, mv]);
  return <motion.span dir="ltr" className="tabular-nums">{text}</motion.span>;
}

export function ReorderPlanner({ items = ITEMS, currency = "GBP", onOrder, className }: ReorderPlannerProps) {
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(items.map((i) => [i.id, suggest(i)])));
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [placed, setPlaced] = useState<Record<string, boolean>>({});
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

  const groups = useMemo(() => {
    const m = new Map<string, ReorderItem[]>();
    for (const i of items) m.set(i.supplier, [...(m.get(i.supplier) ?? []), i]);
    return [...m.entries()];
  }, [items]);
  const lineTotal = (i: ReorderItem) => (off[i.id] ? 0 : (qty[i.id] ?? 0) * i.unitCost);
  const grand = items.reduce((a, i) => a + lineTotal(i), 0);
  const setQ = (i: ReorderItem, n: number) => setQty((q) => ({ ...q, [i.id]: Math.max(0, Math.round(n)) }));

  const stepBtn = "flex size-10 items-center justify-center text-foreground outline-none transition-colors hover:bg-muted active:scale-90 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 disabled:opacity-35";
  return (
    <div className={cn("w-full max-w-2xl", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{items.length} items below target</p>
        <p className="text-sm">Plan total <b className="text-base font-semibold"><Roll value={grand} fmt={fmt} /></b></p>
      </div>
      <div className="grid gap-3">
        {groups.map(([supplier, list]) => {
          const total = list.reduce((a, i) => a + lineTotal(i), 0);
          const lines = list.filter((i) => !off[i.id] && (qty[i.id] ?? 0) > 0);
          const isPlaced = placed[supplier];
          return (
            <section key={supplier} className={cn("overflow-hidden rounded-2xl border bg-card shadow-card transition-colors", isPlaced && "border-success/50")}>
              <header className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5">
                <Truck className="size-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">{supplier}</h3>
                <span className="ms-auto text-sm font-semibold"><Roll value={total} fmt={fmt} /></span>
              </header>
              <ul className={cn("divide-y transition-opacity", isPlaced && "pointer-events-none opacity-60")}>
                {list.map((i) => {
                  const q = qty[i.id] ?? 0;
                  const excluded = off[i.id];
                  return (
                    <li key={i.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5", excluded && "opacity-50")}>
                      <input type="checkbox" aria-label={`Include ${i.name}`} checked={!excluded} onChange={() => setOff((o) => ({ ...o, [i.id]: !o[i.id] }))} className="size-5 shrink-0 accent-[var(--primary)]" />
                      <div className="min-w-[10rem] flex-1">
                        <p className="text-sm font-medium leading-tight">{i.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {i.sku} · on hand <b className={cn("tabular-nums", i.onHand <= i.reorderLevel ? "text-destructive" : "text-foreground")}>{i.onHand}</b> / reorder {i.reorderLevel} · packs of {i.pack}
                        </p>
                      </div>
                      <div role="group" aria-label={`Order quantity for ${i.name}`} className="flex items-center overflow-hidden rounded-lg border bg-background">
                        <button type="button" aria-label="One pack less" disabled={q <= 0 || excluded} onClick={() => setQ(i, q - i.pack)} className={stepBtn}><Minus className="size-4" /></button>
                        <input
                          dir="ltr"
                          inputMode="numeric"
                          aria-label="Quantity"
                          value={q}
                          disabled={excluded}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setQ(i, Number(e.target.value.replace(/\D/g, "")))}
                          className="h-10 w-14 border-x bg-transparent text-center text-sm font-semibold tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
                        />
                        <button type="button" aria-label="One pack more" disabled={excluded} onClick={() => setQ(i, q + i.pack)} className={stepBtn}><Plus className="size-4" /></button>
                      </div>
                      <span className="w-20 text-end text-sm font-medium"><Roll value={lineTotal(i)} fmt={fmt} /></span>
                    </li>
                  );
                })}
              </ul>
              <footer className="flex items-center justify-between gap-3 border-t px-4 py-2.5">
                <p className="text-xs text-muted-foreground">{isPlaced ? "Purchase order sent" : `${lines.length} line${lines.length === 1 ? "" : "s"} to order`}</p>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={!isPlaced && lines.length === 0}
                  onClick={() => {
                    if (!isPlaced) onOrder?.(supplier, lines.map((l) => ({ id: l.id, qty: qty[l.id] })));
                    setPlaced((p) => ({ ...p, [supplier]: !p[supplier] }));
                  }}
                  className={cn("flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40", isPlaced ? "border bg-background" : "bg-primary text-primary-foreground")}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={String(!!isPlaced)} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.12 }}>
                      {isPlaced ? <CircleCheck className="size-4 text-success" /> : <ShoppingCart className="size-4" />}
                    </motion.span>
                  </AnimatePresence>
                  {isPlaced ? "Order created" : "Create order"}
                </motion.button>
              </footer>
            </section>
          );
        })}
      </div>
    </div>
  );
}
