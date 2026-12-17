import type { BlockMeta } from "@/gallery/types";
import { EdgeBack } from "@/blocks/edge-back";

export const meta: BlockMeta = {
  slug: "edge-back",
  title: "Edge back",
  category: "Lists & gestures",
  interaction: "Swipe",
  description: "Open a message, then drag from the leading edge to pull the screen back. A flick finishes the pop; a short drag springs shut.",
  controls: [{ name: "stiffness", label: "Stiffness", type: "range", min: 0, max: 100, default: 70 }],
};

export default function Demo({ stiffness }: { stiffness: number }) {
  return <EdgeBack stiffness={stiffness} />;
}
