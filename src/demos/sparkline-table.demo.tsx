import type { BlockMeta } from "@/gallery/types";
import { SparklineTable } from "@/blocks/sparkline-table";

export const meta: BlockMeta = {
  slug: "sparkline-table",
  title: "Sparkline table",
  category: "Data & charts",
  interaction: "Press",
  description: "A compact metrics table with inline 7-day sparklines and sortable Now and delta columns that glide rows into their new order.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 },
    { name: "fillArea", label: "Area tint", type: "boolean", default: true },
  ],
};

export default function Demo({ bounce, fillArea }: { bounce: number; fillArea: boolean }) {
  return <SparklineTable bounce={bounce} fillArea={fillArea} />;
}
