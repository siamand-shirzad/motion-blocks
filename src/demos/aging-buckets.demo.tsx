import type { BlockMeta } from "@/gallery/types";
import { AgingBuckets } from "@/blocks/aging-buckets";

export const meta: BlockMeta = {
  slug: "aging-buckets",
  title: "Aging buckets",
  category: "App components",
  interaction: "Hover",
  description: "Receivables aging as a stacked bar plus rows. Hover or focus either one to highlight the other; click a bucket to see its biggest debtors.",
  controls: [
    { name: "barHeight", label: "Bar height", type: "range", min: 12, max: 56, default: 28, unit: "px" },
    { name: "gap", label: "Segment gap", type: "range", min: 0, max: 8, default: 3, unit: "px" },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP"], default: "USD" },
  ],
};

export default function Demo({ barHeight, gap, currency }: { barHeight: number; gap: number; currency: string }) {
  return <AgingBuckets barHeight={barHeight} gap={gap} currency={currency} />;
}
