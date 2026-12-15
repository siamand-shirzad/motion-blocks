import type { BlockMeta } from "@/gallery/types";
import { Aspect } from "@/blocks/aspect";

export const meta: BlockMeta = {
  slug: "aspect",
  title: "Aspect",
  category: "Media & players",
  interaction: "Select",
  description: "Pick a crop ratio: the frame springs into each new shape over a centred photo and shows a rule-of-thirds grid while it moves.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 14, unit: "px" },
    { name: "grid", label: "Thirds grid", type: "boolean", default: true },
  ],
};

export default function Demo({ bounce, corner, grid }: { bounce: number; corner: number; grid: boolean }) {
  return <Aspect defaultValue="4:5" bounce={bounce} corner={corner} grid={grid} />;
}
