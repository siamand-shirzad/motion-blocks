import type { BlockMeta } from "@/gallery/types";
import { MorphTabs } from "@/blocks/morph-tabs";

export const meta: BlockMeta = {
  slug: "morph-tabs",
  title: "Morph tabs",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A tab highlight that stretches onto the next tab while the panel eases to the height of its new contents.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <MorphTabs bounce={bounce} corner={corner} />;
}
