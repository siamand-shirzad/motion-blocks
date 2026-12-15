import type { BlockMeta } from "@/gallery/types";
import { ActionNode } from "@/blocks/action-node";

export const meta: BlockMeta = {
  slug: "action-node",
  title: "Action node",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "Workflow-builder step cards. Hover a node to lift it and reveal its ports and Test button; hover an edge to add a step in between.",
  controls: [
    { name: "corner", label: "Corner", type: "range", min: 0, max: 20, default: 12, unit: "px" },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 8, default: 3, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "pulse", label: "Edge pulse", type: "boolean", default: true },
  ],
};

export default function Demo({ corner, lift, bounce, pulse }: { corner: number; lift: number; bounce: number; pulse: boolean }) {
  return <ActionNode corner={corner} lift={lift} bounce={bounce} pulse={pulse} />;
}
