import type { BlockMeta } from "@/gallery/types";
import { MindMap } from "@/blocks/mind-map";

export const meta: BlockMeta = {
  slug: "mind-map",
  title: "Mind map",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A keyboard-first mind map that lays itself out to both sides. Tab adds a subtopic, Enter a sibling, / folds a branch; drag a topic onto another to move it.",
  controls: [
    { name: "spacing", label: "Spacing", type: "range", min: 28, max: 120, step: 4, default: 56, unit: "px" },
    { name: "branchWidth", label: "Branch width", type: "range", min: 1, max: 6, step: 0.5, default: 3, unit: "px" },
    { name: "colorful", label: "Colour by branch", type: "boolean", default: true },
  ],
};

export default function Demo({ spacing, branchWidth, colorful }: { spacing: number; branchWidth: number; colorful: boolean }) {
  return (
    <div className="size-full min-h-0 overflow-hidden rounded-xl border bg-background">
      <MindMap spacing={spacing} branchWidth={branchWidth} colorful={colorful} label="Product launch mind map" />
    </div>
  );
}
