import type { BlockMeta } from "@/gallery/types";
import { DragBall } from "@/blocks/drag-ball";

export const meta: BlockMeta = {
  slug: "drag-ball",
  title: "Drag ball",
  category: "Lists & gestures",
  interaction: "Drag",
  description: "A rubber ball in a box: grab it, throw it and watch it squash and bounce off the walls until it settles. Arrow keys and Space push it from the keyboard.",
  controls: [
    { name: "gravity", label: "Gravity", type: "range", min: 0, max: 3200, step: 100, default: 1800, unit: "px/s²" },
    { name: "bounciness", label: "Bounciness", type: "range", min: 0, max: 95, default: 72, unit: "%" },
    { name: "size", label: "Size", type: "range", min: 28, max: 80, default: 48, unit: "px" },
  ],
};

export default function Demo({ gravity, bounciness, size }: { gravity: number; bounciness: number; size: number }) {
  return <DragBall gravity={gravity} bounciness={bounciness} size={size} />;
}
