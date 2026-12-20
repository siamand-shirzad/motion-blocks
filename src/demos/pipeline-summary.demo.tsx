import type { BlockMeta } from "@/gallery/types";
import { PipelineSummary, type PipelineStage } from "@/blocks/pipeline-summary";

export const meta: BlockMeta = {
  slug: "pipeline-summary",
  title: "Pipeline summary",
  category: "app-components",
  interaction: "Hover",
  description: "A sales funnel whose bars narrow with each stage and show conversion between them. Hover a stage for value and time in stage.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 200, default: 80, unit: "ms" },
    { name: "minWidth", label: "Minimum bar width", type: "range", min: 10, max: 40, default: 22, unit: "%" },
  ],
};

const STAGES: PipelineStage[] = [
  { id: "lead", name: "New enquiries", deals: 148, value: 612000, days: 2 },
  { id: "quote", name: "Quote sent", deals: 96, value: 538000, days: 4 },
  { id: "neg", name: "Negotiation", deals: 51, value: 331000, days: 9 },
  { id: "order", name: "Order confirmed", deals: 34, value: 244000, days: 3 },
  { id: "paid", name: "Paid", deals: 29, value: 213000, days: 6 },
];

export default function Demo({ stagger, minWidth }: { stagger: number; minWidth: number }) {
  return (
    <div className="w-full max-w-sm">
      <PipelineSummary stages={STAGES} stagger={stagger} minWidth={minWidth} />
    </div>
  );
}
