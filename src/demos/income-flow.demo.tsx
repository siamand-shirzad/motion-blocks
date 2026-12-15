import type { BlockMeta } from "@/gallery/types";
import { IncomeFlow } from "@/blocks/income-flow";

export const meta: BlockMeta = {
  slug: "income-flow",
  title: "Income flow",
  category: "Data & charts",
  interaction: "Hover",
  description: "A waterfall from monthly income down to what you keep. Hover or tab through the steps to see each amount, its share and the balance after it.",
  controls: [
    { name: "corner", label: "Corner", type: "range", min: 0, max: 12, default: 5, unit: "px" },
    { name: "gap", label: "Gap", type: "range", min: 2, max: 16, default: 8, unit: "px" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 200, default: 70, unit: "ms" },
    { name: "connectors", label: "Connectors", type: "boolean", default: true },
  ],
};

export default function Demo({ corner, gap, stagger, connectors }: { corner: number; gap: number; stagger: number; connectors: boolean }) {
  return <IncomeFlow corner={corner} gap={gap} stagger={stagger} connectors={connectors} height={140} />;
}
