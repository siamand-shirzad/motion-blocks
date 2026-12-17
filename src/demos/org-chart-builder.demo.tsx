import type { BlockMeta } from "@/gallery/types";
import { OrgChartBuilder } from "@/blocks/org-chart-builder";

export const meta: BlockMeta = {
  slug: "org-chart-builder",
  title: "Org chart builder",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A people tree you can reshape: drag a card onto another to change who they report to, collapse teams into headcounts, add reports, search to jump to a person, and flip the layout with an animated reflow.",
  controls: [
    { name: "direction", label: "Layout", type: "select", options: ["down", "right"], default: "down" },
    { name: "spacing", label: "Card spacing", type: "range", min: 8, max: 64, default: 24, unit: "px" },
    { name: "levelGap", label: "Level gap", type: "range", min: 32, max: 120, default: 64, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ direction, spacing, levelGap, sound }: { direction: "down" | "right"; spacing: number; levelGap: number; sound: boolean }) {
  return <OrgChartBuilder direction={direction} spacing={spacing} levelGap={levelGap} sound={sound} />;
}
