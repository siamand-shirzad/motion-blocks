import type { BlockMeta } from "@/gallery/types";
import { ProductProfitTable } from "@/blocks/product-profit-table";

export const meta: BlockMeta = {
  slug: "product-profit-table",
  title: "Product profit table",
  category: "app-components",
  interaction: "Press",
  description: "A profit report you sort by pressing column headers, with margin bars checked against a target and sparkline trends that draw in.",
  layout: "wide",
  controls: [
    { name: "targetMargin", label: "Target margin", type: "range", min: 5, max: 50, default: 30, unit: "%" },
    { name: "sparkHeight", label: "Sparkline height", type: "range", min: 18, max: 44, default: 28, unit: "px" },
    { name: "currency", label: "Currency", type: "select", options: ["GBP", "USD", "EUR"], default: "GBP" },
  ],
};

export default function Demo({ targetMargin, sparkHeight, currency }: { targetMargin: number; sparkHeight: number; currency: string }) {
  return (
    <div className="w-full max-w-4xl">
      <ProductProfitTable targetMargin={targetMargin} sparkHeight={sparkHeight} currency={currency} />
    </div>
  );
}
