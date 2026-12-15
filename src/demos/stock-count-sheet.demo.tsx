import type { BlockMeta } from "@/gallery/types";
import { StockCountSheet } from "@/blocks/stock-count-sheet";

export const meta: BlockMeta = {
  slug: "stock-count-sheet",
  title: "Stock count sheet",
  category: "App components",
  interaction: "Type",
  description: "A warehouse counting sheet. Type the counted quantity and Enter drops to the next row while the variance is highlighted by size.",
  controls: [{ name: "tolerance", label: "Tolerance", type: "range", min: 0, max: 20, default: 5, unit: " units" }],
};

export default function Demo({ tolerance }: { tolerance: number }) {
  return <StockCountSheet tolerance={tolerance} />;
}
