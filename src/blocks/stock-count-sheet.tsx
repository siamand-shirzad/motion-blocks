// Stock count sheet: the warehouse counting form. Every row shows the system
// quantity beside a "counted" field; type what is on the shelf and the
// variance appears at once, highlighted by size (exact match, small, or beyond
// the tolerance you set). Built for a fast hands-on-keyboard pass: Enter and
// ↓ move to the next row's field, ↑ to the previous, and the focused row
// scrolls into view. A progress bar tracks how many lines are counted, a filter
// shows only the lines that differ, and Submit unlocks once every line has a
// count, summarising shortages and surpluses.
//
// Variance is also written out (+3 / −12) and paired with an icon, not just
// colour. Number fields are dir="ltr"; the rest follows the page direction.

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck, ClipboardCheck, Equal, Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/cn";

export type CountLine = { id: string; sku: string; name: string; unit: string; system: number };

export type StockCountSheetProps = {
  lines?: CountLine[];
  /** Variance (in units) beyond which a line is flagged as a large difference. */
  tolerance?: number;
  warehouse?: string;
  onSubmit?: (counts: Record<string, number>) => void;
  className?: string;
};

const LINES: CountLine[] = [
  { id: "1", sku: "GB-12", name: "Gypsum board 12.5 mm", unit: "sheet", system: 420 },
  { id: "2", sku: "GB-15", name: "Fire-rated board 15 mm", unit: "sheet", system: 96 },
  { id: "3", sku: "ST-70", name: "Steel stud 70 mm × 3 m", unit: "pc", system: 1180 },
  { id: "4", sku: "TR-24", name: "Ceiling main tee 3.6 m", unit: "pc", system: 35 },
  { id: "5", sku: "SC-25", name: "Drywall screws 25 mm", unit: "box", system: 210 },
  { id: "6", sku: "JC-20", name: "Joint compound 20 kg", unit: "bag", system: 58 },
  { id: "7", sku: "TL-60", name: "Mineral fibre tile 600 × 600", unit: "carton", system: 14 },
];

export function StockCountSheet({ lines = LINES, tolerance = 5, warehouse = "Main warehouse · Aisle B", onSubmit, className }: StockCountSheetProps) {
  const [counts, setCounts] = useState<Record<string, string>>({ "1": "420", "2": "93" });
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [done, setDone] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const rows = useMemo(
    () =>
      lines.map((l) => {
        const raw = counts[l.id];
        const counted = raw === undefined || raw.trim() === "" || Number.isNaN(Number(raw)) ? null : Number(raw);
        return { ...l, counted, variance: counted === null ? null : counted - l.system };
      }),
    [lines, counts],
  );
  const countedN = rows.filter((r) => r.counted !== null).length;
  const diffs = rows.filter((r) => r.variance !== null && r.variance !== 0);
  const short = diffs.filter((r) => (r.variance ?? 0) < 0).reduce((a, r) => a + Math.abs(r.variance ?? 0), 0);
  const surplus = diffs.filter((r) => (r.variance ?? 0) > 0).reduce((a, r) => a + (r.variance ?? 0), 0);
  const visible = onlyDiff ? rows.filter((r) => r.variance !== null && r.variance !== 0) : rows;
  const complete = countedN === rows.length;

  const focusRow = (id: string, dir: 1 | -1) => {
    const idx = visible.findIndex((r) => r.id === id) + dir;
    const el = inputs.current[idx];
    if (el) {
      el.focus();
      el.select();
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  };

  return (
    <div className={cn("w-full max-w-2xl rounded-2xl border bg-card shadow-card", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div>
          <h3 className="text-sm font-semibold">Stock count</h3>
          <p className="text-xs text-muted-foreground">{warehouse}</p>
        </div>
        <button type="button" aria-pressed={onlyDiff} onClick={() => setOnlyDiff((v) => !v)} className={cn("flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", onlyDiff ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>
          {onlyDiff ? <EyeOff className="size-4" /> : <Eye className="size-4" />} Differences only ({diffs.length})
        </button>
      </div>
      <div className="px-4 pt-3">
        <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
          <span>{countedN} of {rows.length} lines counted</span>
          <span className="tabular-nums">{Math.round((countedN / rows.length) * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={countedN} aria-label="Counting progress">
          <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${(countedN / rows.length) * 100}%` }} transition={{ type: "spring", stiffness: 200, damping: 26 }} />
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_5rem] gap-2 px-4 pb-1 pt-4 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <span>Product</span><span className="text-end">System</span><span className="text-end">Counted</span><span className="text-end">Variance</span>
      </div>
      <ul className="px-2 pb-2">
        <AnimatePresence initial={false}>
          {visible.map((r, i) => {
            const v = r.variance;
            const big = v !== null && Math.abs(v) > tolerance;
            const tone = v === null ? "" : v === 0 ? "text-success" : big ? "text-destructive" : "text-warning";
            return (
              <motion.li key={r.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className={cn("grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_5rem] items-center gap-2 rounded-xl px-2 py-1.5 transition-colors", v !== null && v !== 0 && (big ? "bg-destructive/8" : "bg-warning/10"))}>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium leading-tight">{r.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{r.sku} · {r.unit}</span>
                </span>
                <span dir="ltr" className="text-end text-sm tabular-nums text-muted-foreground">{r.system}</span>
                <input
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  dir="ltr"
                  inputMode="numeric"
                  aria-label={`Counted quantity for ${r.name}`}
                  value={counts[r.id] ?? ""}
                  placeholder="–"
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setCounts((c) => ({ ...c, [r.id]: e.target.value.replace(/[^\d.]/g, "") }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === "ArrowDown") {
                      e.preventDefault();
                      focusRow(r.id, 1);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      focusRow(r.id, -1);
                    }
                  }}
                  className={cn("h-10 w-full rounded-lg border bg-background px-2 text-end text-sm font-semibold tabular-nums outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50", v !== null && v !== 0 && "border-current", tone)}
                />
                <span dir="ltr" className={cn("flex items-center justify-end gap-1 text-end text-sm font-semibold tabular-nums", tone)}>
                  <AnimatePresence mode="wait" initial={false}>
                    {v !== null && (
                      <motion.span key={String(v)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.12 }} className="flex items-center gap-1">
                        {v === 0 ? <Equal className="size-3.5" /> : big ? <CircleAlert className="size-3.5" /> : null}
                        {v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0"}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {visible.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">No differences so far.</li>}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
        <p className="text-xs text-muted-foreground">
          Short <b dir="ltr" className="font-semibold tabular-nums text-destructive">{short}</b> · Surplus <b dir="ltr" className="font-semibold tabular-nums text-success">{surplus}</b> · <kbd className="rounded border px-1 text-[10px]">Enter</kbd> next
        </p>
        <motion.button type="button" whileTap={complete ? { scale: 0.96 } : undefined} disabled={!complete} onClick={() => { setDone(true); onSubmit?.(Object.fromEntries(rows.map((r) => [r.id, r.counted ?? 0]))); }} className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40">
          {done ? <CircleCheck className="size-4" /> : <ClipboardCheck className="size-4" />} {done ? "Submitted" : "Submit count"}
        </motion.button>
      </div>
    </div>
  );
}
