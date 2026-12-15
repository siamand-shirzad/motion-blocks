import type { BlockMeta } from "@/gallery/types";
import { ImageCompare } from "@/blocks/image-compare";

export const meta: BlockMeta = {
  slug: "image-compare",
  title: "Image compare",
  category: "Media & players",
  interaction: "Drag",
  description: "A before/after slider for edits, redesigns or retouching. Drag the handle or press anywhere and the divider springs to your finger.",
  controls: [
    { name: "defaultPosition", label: "Start at", type: "range", min: 0, max: 100, default: 50, unit: "%" },
    { name: "orientation", label: "Orientation", type: "select", options: ["horizontal", "vertical"], default: "horizontal" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "showLabels", label: "Labels", type: "boolean", default: true },
  ],
};

export default function Demo({ defaultPosition, orientation, bounce, showLabels }: { defaultPosition: number; orientation: "horizontal" | "vertical"; bounce: number; showLabels: boolean }) {
  return <ImageCompare key={`${orientation}-${defaultPosition}`} defaultPosition={defaultPosition} orientation={orientation} bounce={bounce} showLabels={showLabels} />;
}
