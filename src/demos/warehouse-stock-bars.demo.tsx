import type { BlockMeta } from "@/gallery/types";
import { WarehouseStockBars } from "@/blocks/warehouse-stock-bars";

export const meta: BlockMeta = {
  slug: "warehouse-stock-bars",
  title: "Warehouse stock bars",
  category: "App components",
  interaction: "Hover",
  description: "Stock split across warehouses as category-segmented bars on one shared scale. Hover a segment for the exact units; toggle categories from the legend.",
  controls: [
    { name: "barHeight", label: "Bar height", type: "range", min: 12, max: 44, default: 26, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 14, default: 6, unit: "px" },
  ],
};

export default function Demo({ barHeight, corner }: { barHeight: number; corner: number }) {
  return <WarehouseStockBars barHeight={barHeight} corner={corner} />;
}
