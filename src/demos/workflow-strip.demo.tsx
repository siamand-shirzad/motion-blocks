import type { BlockMeta } from "@/gallery/types";
import { WorkflowStrip } from "@/blocks/workflow-strip";

export const meta: BlockMeta = {
  slug: "workflow-strip",
  title: "Workflow strip",
  category: "app-components",
  interaction: "Press",
  description: "Where a document stands in its workflow: done, partial, current and to-do steps. Press a step to slide open its details; a cancelled document becomes one banner.",
  controls: [
    { name: "layout", label: "Layout", type: "select", options: ["auto", "horizontal", "vertical"], default: "auto" },
    { name: "cancelled", label: "Cancelled", type: "boolean", default: false },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
  ],
};

export default function Demo({ layout, cancelled, bounce }: { layout: "auto" | "horizontal" | "vertical"; cancelled: boolean; bounce: number }) {
  return <WorkflowStrip layout={layout} cancelled={cancelled} bounce={bounce} className="max-w-4xl" />;
}
