import type { BlockMeta } from "@/gallery/types";
import { GravityTags } from "@/blocks/gravity-tags";

export const meta: BlockMeta = {
  slug: "gravity-tags",
  title: "Gravity tags",
  category: "Text & effects",
  interaction: "Hover",
  description: "Topic tags that tumble into a box, pile on the floor and scatter when the pointer sweeps through. A lively way to show skills or interests.",
  controls: [
    { name: "gravity", label: "Gravity", type: "range", min: 0, max: 100, default: 50 },
    { name: "repel", label: "Repel", type: "range", min: 0, max: 100, default: 55 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ gravity, repel, bounce }: { gravity: number; repel: number; bounce: number }) {
  return <GravityTags className="w-[20rem] max-w-full" gravity={gravity} repel={repel} bounce={bounce} />;
}
