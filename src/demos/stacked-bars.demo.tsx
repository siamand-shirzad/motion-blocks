import type { BlockMeta } from "@/gallery/types";
import { StackedBars } from "@/blocks/stacked-bars";

export const meta: BlockMeta = {
  slug: "stacked-bars",
  title: "Stacked bars",
  category: "Data & charts",
  interaction: "Hover",
  description: "Monthly bars split by source. Hover a segment or a legend item to light one series across every month, or switch to 100% shares.",
  controls: [
    { name: "normalized", label: "100% stacked", type: "boolean", default: false },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 14, default: 6, unit: "px" },
    { name: "segmentGap", label: "Segment gap", type: "range", min: 0, max: 4, default: 2, unit: "px" },
    { name: "barWidth", label: "Bar width", type: "range", min: 20, max: 100, default: 62, unit: "%" },
  ],
};

export default function Demo({ normalized, corner, segmentGap, barWidth }: { normalized: boolean; corner: number; segmentGap: number; barWidth: number }) {
  return <StackedBars normalized={normalized} corner={corner} segmentGap={segmentGap} barWidth={barWidth} height={130} />;
}
