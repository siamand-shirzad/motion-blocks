import type { BlockMeta } from "@/gallery/types";
import { MoneyFlow } from "@/blocks/money-flow";

export const meta: BlockMeta = {
  slug: "money-flow",
  title: "Money flow",
  category: "Data & charts",
  interaction: "Hover",
  description: "A Sankey of a month's money, from income sources through one account into spending and saving. Hover a ribbon or node to trace it.",
  controls: [
    { name: "curvature", label: "Curvature", type: "range", min: 0, max: 100, default: 55 },
    { name: "nodeWidth", label: "Node width", type: "range", min: 2, max: 16, default: 8, unit: "px" },
    { name: "flowSpeed", label: "Flow speed", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ curvature, nodeWidth, flowSpeed }: { curvature: number; nodeWidth: number; flowSpeed: number }) {
  return <MoneyFlow curvature={curvature} nodeWidth={nodeWidth} flowSpeed={flowSpeed} height={170} />;
}
