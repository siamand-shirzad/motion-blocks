import type { BlockMeta } from "@/gallery/types";
import { PriorityQueue } from "@/blocks/priority-queue";

export const meta: BlockMeta = {
  slug: "priority-queue",
  title: "Priority queue",
  category: "Lists & gestures",
  interaction: "Press",
  description: "A focus stack where the top task owns the Now badge. Promote any waiting row to glide it into first place, or check off the top item to pull the next one up.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 34 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return <PriorityQueue bounce={bounce} />;
}
