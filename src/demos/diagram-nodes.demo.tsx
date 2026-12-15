import type { BlockMeta } from "@/gallery/types";
import { DiagramNodes } from "@/blocks/diagram-nodes";

export const meta: BlockMeta = {
  slug: "diagram-nodes",
  title: "Diagram nodes",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A node-graph editor with typed ports. Drag a wire from an output to an input; wrong types are refused with a shake, and data dots flow along every wire. Drop a wire on empty canvas to add a node that fits.",
  controls: [
    { name: "flowSpeed", label: "Flow speed", type: "range", min: 0, max: 100, step: 5, default: 50 },
    { name: "curvature", label: "Wire curve", type: "range", min: 20, max: 100, step: 5, default: 50, unit: "%" },
    { name: "snap", label: "Snap to grid", type: "boolean", default: false },
  ],
};

export default function Demo({ flowSpeed, curvature, snap }: { flowSpeed: number; curvature: number; snap: boolean }) {
  return (
    <div className="size-full min-h-0 overflow-hidden rounded-xl border bg-background">
      <DiagramNodes flowSpeed={flowSpeed} curvature={curvature} snap={snap} label="Order automation" />
    </div>
  );
}
