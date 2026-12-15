import type { BlockMeta } from "@/gallery/types";
import { PriceChart } from "@/blocks/price-chart";

export const meta: BlockMeta = {
  slug: "price-chart",
  title: "Price chart",
  category: "Data & charts",
  interaction: "Drag",
  description: "Drag across a price history to measure the gain or loss between two days. Drag a handle to adjust, tap to clear, or use the two sliders.",
  controls: [
    { name: "strokeWidth", label: "Line width", type: "range", min: 1, max: 4, step: 0.5, default: 2, unit: "px" },
    { name: "showArea", label: "Area fill", type: "boolean", default: true },
    { name: "bandStrength", label: "Band strength", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ strokeWidth, showArea, bandStrength }: { strokeWidth: number; showArea: boolean; bandStrength: number }) {
  return <PriceChart name="Ether" strokeWidth={strokeWidth} showArea={showArea} bandStrength={bandStrength} height={150} />;
}
