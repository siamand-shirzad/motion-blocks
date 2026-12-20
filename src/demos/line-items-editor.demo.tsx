import type { BlockMeta } from "@/gallery/types";
import { LineItemsEditor } from "@/blocks/line-items-editor";

export const meta: BlockMeta = {
  slug: "line-items-editor",
  title: "Line items editor",
  category: "app-components",
  interaction: "Type",
  description: "Invoice lines with a searchable product picker and stock hints, drag-to-reorder rows and live totals. Turns into cards in a narrow container.",
  layout: "wide",
  controls: [
    { name: "defaultTaxRate", label: "Tax on new lines", type: "range", min: 0, max: 25, default: 10, unit: "%" },
    { name: "showDiscount", label: "Discount column", type: "boolean", default: true },
    { name: "reorderable", label: "Drag to reorder", type: "boolean", default: true },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP"], default: "USD" },
  ],
};

export default function Demo({ defaultTaxRate, showDiscount, reorderable, currency }: { defaultTaxRate: number; showDiscount: boolean; reorderable: boolean; currency: string }) {
  return (
    <div className="w-full max-w-4xl">
      <LineItemsEditor defaultTaxRate={defaultTaxRate} showDiscount={showDiscount} reorderable={reorderable} currency={currency} />
    </div>
  );
}
