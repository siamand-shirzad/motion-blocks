import type { BlockMeta } from "@/gallery/types";
import { Pillars } from "@/blocks/pillars";

export const meta: BlockMeta = {
  slug: "pillars",
  title: "Pillars",
  category: "Data & charts",
  interaction: "Hover",
  description: "A bar chart of small 3D columns. Hover or tab to a pillar and it rises with its value while the rest step back.",
  controls: [
    { name: "depth", label: "Depth", type: "range", min: 0, max: 16, default: 8, unit: "px" },
    { name: "gap", label: "Gap", type: "range", min: 2, max: 20, default: 10, unit: "px" },
    { name: "rise", label: "Rise", type: "range", min: 0, max: 100, default: 40 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ depth, gap, rise, bounce }: { depth: number; gap: number; rise: number; bounce: number }) {
  return <Pillars depth={depth} gap={gap} rise={rise} bounce={bounce} height={140} />;
}
