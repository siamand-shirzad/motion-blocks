import type { BlockMeta } from "@/gallery/types";
import { ReorderPlanner } from "@/blocks/reorder-planner";

export const meta: BlockMeta = {
  slug: "reorder-planner",
  title: "Reorder planner",
  category: "App components",
  interaction: "Press",
  description: "Suggested purchases grouped by supplier. Step each quantity a pack at a time, untick lines, and create the order per supplier.",
  layout: "wide",
  controls: [{ name: "currency", label: "Currency", type: "select", options: ["GBP", "USD", "EUR"], default: "GBP" }],
};

export default function Demo({ currency }: { currency: string }) {
  return <ReorderPlanner currency={currency} />;
}
