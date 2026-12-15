import type { BlockMeta } from "@/gallery/types";
import { Expenses } from "@/blocks/expenses";

export const meta: BlockMeta = {
  slug: "expenses",
  title: "Expenses",
  category: "Data & charts",
  interaction: "Hover",
  description: "A spending donut with its category list. Hover a slice or a row and the slice lifts out while the centre rolls to that category's amount.",
  controls: [
    { name: "thickness", label: "Thickness", type: "range", min: 8, max: 40, default: 22, unit: "px" },
    { name: "padAngle", label: "Slice gap", type: "range", min: 0, max: 8, step: 0.5, default: 2, unit: "°" },
    { name: "pop", label: "Pop out", type: "range", min: 0, max: 14, default: 6, unit: "px" },
  ],
};

export default function Demo({ thickness, padAngle, pop }: { thickness: number; padAngle: number; pop: number }) {
  return <Expenses month="November" thickness={thickness} padAngle={padAngle} pop={pop} />;
}
