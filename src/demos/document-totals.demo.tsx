import type { BlockMeta } from "@/gallery/types";
import { DocumentTotals } from "@/blocks/document-totals";

export const meta: BlockMeta = {
  slug: "document-totals",
  title: "Document totals",
  category: "app-components",
  interaction: "Type",
  description: "The totals box of an invoice: edit the discount, tax, shipping and received amounts and watch every figure and the amount due roll to its new value.",
  controls: [
    { name: "stiffness", label: "Roll stiffness", type: "range", min: 80, max: 500, default: 220 },
    { name: "defaultTaxRate", label: "Tax rate", type: "range", min: 0, max: 30, default: 20, unit: "%" },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP"], default: "USD" },
  ],
};

export default function Demo({ stiffness, defaultTaxRate, currency }: { stiffness: number; defaultTaxRate: number; currency: string }) {
  return <DocumentTotals key={defaultTaxRate} stiffness={stiffness} defaultTaxRate={defaultTaxRate} currency={currency} />;
}
