// Warehouse stock bars: how stock is spread across warehouses. One horizontal
// bar per warehouse, split into category segments, all drawn on the same scale
// so lengths compare honestly. Hover (or Tab to) a segment for a tooltip with
// the warehouse, category, units and share; the other segments dim. Legend
// chips toggle a category on and off and the bars re-measure with a spring.
//
// Bars grow in from the inline start and mirror in RTL. Each segment is a
// focusable element with an aria-label, so the same facts reach keyboard and
// screen-reader users. Numbers are tabular and dir="ltr".

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type StockSegment = { category: string; units: number };
export type WarehouseStock = { warehouse: string; city: string; segments: StockSegment[] };

export type WarehouseStockBarsProps = {
  data?: WarehouseStock[];
  /** Category display order (and colour order). */
  categories?: string[];
  unit?: string;
  barHeight?: number;
  /** Corner radius of segments in px. */
  corner?: number;
  className?: string;
};

const CATS = ["Boards", "Metal framing", "Ceilings", "Finishing"];
const COLORS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4"];

const DATA: WarehouseStock[] = [
  { warehouse: "Leeds central", city: "Leeds", segments: [{ category: "Boards", units: 4200 }, { category: "Metal framing", units: 2600 }, { category: "Ceilings", units: 1500 }, { category: "Finishing", units: 900 }] },
  { warehouse: "Manchester depot", city: "Manchester", segments: [{ category: "Boards", units: 2900 }, { category: "Metal framing", units: 1800 }, { category: "Ceilings", units: 2200 }, { category: "Finishing", units: 600 }] },
  { warehouse: "Sheffield yard", city: "Sheffield", segments: [{ category: "Boards", units: 1600 }, { category: "Metal framing", units: 2100 }, { category: "Ceilings", units: 400 }, { category: "Finishing", units: 350 }] },
  { warehouse: "Hull quay", city: "Hull", segments: [{ category: "Boards", units: 800 }, { category: "Metal framing", units: 500 }, { category: "Ceilings", units: 300 }, { category: "Finishing", units: 220 }] },
];

export function WarehouseStockBars({ data = DATA, categories = CATS, unit = "units", barHeight = 26, corner = 6, className }: WarehouseStockBarsProps) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [tip, setTip] = useState<{ w: string; c: string; x: number; y: number } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const nf = new Intl.NumberFormat("en-US");

  const rows = useMemo(
    () =>
      data.map((w) => {
        const segs = categories.map((c, i) => ({ category: c, tone: COLORS[i % COLORS.length], units: hidden.has(c) ? 0 : (w.segments.find((s) => s.category === c)?.units ?? 0), all: w.segments.find((s) => s.category === c)?.units ?? 0 }));
        return { ...w, segs, total: segs.reduce((a, s) => a + s.units, 0) };
      }),
    [data, categories, hidden],
  );
  const max = Math.max(1, ...rows.map((r) => r.total));
  const grand = rows.reduce((a, r) => a + r.total, 0);

  const move = (e: React.PointerEvent, w: string, c: string) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setTip({ w, c, x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const tipRow = tip && rows.find((r) => r.warehouse === tip.w);
  const tipSeg = tipRow?.segs.find((s) => s.category === tip?.c);

  return (
    <div ref={box} className={cn("relative w-full max-w-xl rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Stock on hand</p>
          <p dir="ltr" className="text-2xl font-semibold tabular-nums">{nf.format(grand)} <span className="text-sm font-normal text-muted-foreground">{unit}</span></p>
        </div>
        <div role="group" aria-label="Categories" className="flex flex-wrap justify-end gap-1.5">
          {categories.map((c, i) => {
            const on = !hidden.has(c);
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(c)) n.delete(c); else n.add(c); return n; })} className={cn("flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium outline-none transition-opacity focus-visible:ring-[3px] focus-visible:ring-ring/50", !on && "opacity-45")}>
                <span className={cn("size-2 rounded-full", COLORS[i % COLORS.length])} /> {c}
              </button>
            );
          })}
        </div>
      </div>
      <ul className="grid gap-3.5">
        {rows.map((r, ri) => (
          <li key={r.warehouse} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.75rem] items-center gap-3">
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium leading-tight">{r.warehouse}</span>
              <span className="block text-[11px] text-muted-foreground">{grand ? Math.round((r.total / grand) * 100) : 0}% of stock</span>
            </span>
            <div className="flex" style={{ width: `${(r.total / max) * 100}%`, transition: "width 0.5s cubic-bezier(.2,.8,.2,1)", gap: 2, height: barHeight }} dir="ltr">
              {r.segs.map((s, si) => {
                const key = `${r.warehouse}|${s.category}`;
                const dim = (tip && !(tip.w === r.warehouse && tip.c === s.category)) || (focus && focus !== key);
                return (
                  <motion.div
                    key={s.category}
                    tabIndex={s.units ? 0 : -1}
                    role="img"
                    aria-label={`${r.warehouse}, ${s.category}: ${nf.format(s.units)} ${unit}, ${r.total ? Math.round((s.units / r.total) * 100) : 0} percent of this warehouse`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1, opacity: dim ? 0.35 : 1 }}
                    transition={{ scaleX: { type: "spring", stiffness: 160, damping: 22, delay: ri * 0.07 + si * 0.04 }, opacity: { duration: 0.15 } }}
                    onPointerEnter={(e) => move(e, r.warehouse, s.category)}
                    onPointerMove={(e) => move(e, r.warehouse, s.category)}
                    onPointerLeave={() => setTip(null)}
                    onFocus={(e) => {
                      const a = e.currentTarget.getBoundingClientRect();
                      const b = box.current?.getBoundingClientRect();
                      setFocus(key);
                      if (b) setTip({ w: r.warehouse, c: s.category, x: a.left - b.left + a.width / 2, y: a.top - b.top });
                    }}
                    onBlur={() => {
                      setFocus(null);
                      setTip(null);
                    }}
                    style={{ flexGrow: s.units, flexBasis: 0, minWidth: s.units ? 3 : 0, originX: 0, borderRadius: corner }}
                    className={cn("outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60", s.tone)}
                  />
                );
              })}
            </div>
            <span dir="ltr" className="text-end text-sm font-semibold tabular-nums">{nf.format(r.total)}</span>
          </li>
        ))}
      </ul>
      <AnimatePresence>
        {tip && tipSeg && tipRow && (
          <motion.div
            key="tip"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            style={{ left: tip.x, top: tip.y - 12 }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-xl border bg-popover px-3 py-2 text-xs shadow-raised"
          >
            <p className="font-semibold">{tipRow.warehouse}</p>
            <p className="text-muted-foreground">{tipSeg.category}</p>
            <p dir="ltr" className="mt-0.5 tabular-nums"><b className="text-sm">{nf.format(tipSeg.units)}</b> {unit} · {tipRow.total ? Math.round((tipSeg.units / tipRow.total) * 100) : 0}%</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
