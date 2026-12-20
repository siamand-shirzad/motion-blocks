import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { StockLevelBadge } from "@/blocks/stock-level-badge";

export const meta: BlockMeta = {
  slug: "stock-level-badge",
  title: "Stock level badge",
  category: "app-components",
  interaction: "Hover",
  description: "A status pill with a mini bar comparing on-hand stock to its reorder level. Hover or focus for days of cover and a suggested order.",
  controls: [
    { name: "width", label: "Bar width", type: "range", min: 64, max: 180, default: 112, unit: "px" },
    { name: "variant", label: "Variant", type: "select", options: ["pill", "bar"], default: "pill" },
  ],
};

const ROWS = [
  { name: "Gypsum board 12.5 mm", onHand: 420, reorder: 150, use: 22, unit: "sheets" },
  { name: "Fire-rated board 15 mm", onHand: 96, reorder: 80, use: 9, unit: "sheets" },
  { name: "Ceiling main tee 3.6 m", onHand: 35, reorder: 60, use: 12, unit: "pcs" },
  { name: "Mineral fibre tile", onHand: 0, reorder: 20, use: 3, unit: "cartons" },
  { name: "Steel stud 70 mm", onHand: 1180, reorder: 300, use: 40, unit: "pcs" },
];

export default function Demo({ width, variant }: { width: number; variant: "pill" | "bar" }) {
  const [boost, setBoost] = useState(0);
  return (
    <div className="w-full max-w-md rounded-2xl border bg-card p-3 shadow-card">
      <ul className="grid">
        {ROWS.map((r, i) => (
          <li key={r.name} className="flex min-h-14 items-center justify-between gap-3 border-b px-2 py-2 last:border-b-0">
            <span className="min-w-0 truncate text-sm font-medium">{r.name}</span>
            <StockLevelBadge onHand={i === 2 ? r.onHand + boost : r.onHand} reorderLevel={r.reorder} dailyUse={r.use} unit={r.unit} width={width} variant={variant} />
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setBoost((b) => (b >= 60 ? 0 : b + 30))} className="mt-2 h-10 rounded-lg border px-3 text-xs font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        Receive main tees (+30)
      </button>
    </div>
  );
}
