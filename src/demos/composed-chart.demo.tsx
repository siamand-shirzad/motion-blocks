import type { BlockMeta } from "@/gallery/types";
import { ComposedChart } from "@/blocks/composed-chart";

export const meta: BlockMeta = {
  slug: "composed-chart",
  title: "Composed chart",
  category: "Data & charts",
  interaction: "Hover",
  description: "Bars, a line and a target band on one chart. Hover or arrow through the months to read every series at once.",
  controls: [
    { name: "barRadius", label: "Bar corner", type: "range", min: 0, max: 10, default: 4, unit: "px" },
    { name: "barWidth", label: "Bar width", type: "range", min: 20, max: 90, default: 56, unit: "%" },
    { name: "smooth", label: "Smooth lines", type: "boolean", default: true },
    { name: "showTarget", label: "Target band", type: "boolean", default: true },
  ],
};

export default function Demo({ barRadius, barWidth, smooth, showTarget }: { barRadius: number; barWidth: number; smooth: boolean; showTarget: boolean }) {
  return <ComposedChart barRadius={barRadius} barWidth={barWidth} smooth={smooth} showTarget={showTarget} height={170} />;
}
