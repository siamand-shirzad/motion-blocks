import type { BlockMeta } from "@/gallery/types";
import { ComparisonMatrix } from "@/blocks/comparison-matrix";

export const meta: BlockMeta = {
  slug: "comparison-matrix",
  title: "Comparison matrix",
  category: "Data & charts",
  interaction: "Press",
  layout: "wide",
  description: "Compare plan tiers with a sliding monthly/annual toggle, clickable column spotlight, and a filter that collapses shared rows to show differences only.",
  controls: [
    { name: "annual", label: "Start annual", type: "boolean", default: true },
    { name: "diffsOnly", label: "Differences only", type: "boolean", default: false },
  ],
};

export default function Demo({ annual, diffsOnly }: { annual: boolean; diffsOnly: boolean }) {
  return <ComparisonMatrix key={`${annual}-${diffsOnly}`} annual={annual} diffsOnly={diffsOnly} />;
}
