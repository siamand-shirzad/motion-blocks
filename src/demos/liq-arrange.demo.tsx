import type { BlockMeta } from "@/gallery/types";
import { LiqArrange } from "@/blocks/liq-arrange";

export const meta: BlockMeta = {
  slug: "liq-arrange",
  title: "Liquid arrange",
  category: "Lists & gestures",
  interaction: "Drag",
  description: "A reorderable list whose dragged row stretches with its speed like a drop of liquid while the others flow aside. Grips also move rows with the arrow keys.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 100, default: 60 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 14, unit: "px" },
  ],
};

export default function Demo({ stretch, bounce, corner }: { stretch: number; bounce: number; corner: number }) {
  return <LiqArrange stretch={stretch} bounce={bounce} corner={corner} label="Today's priorities" />;
}
