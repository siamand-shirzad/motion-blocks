import type { BlockMeta } from "@/gallery/types";
import { TodoTower } from "@/blocks/todo-tower";

export const meta: BlockMeta = {
  slug: "todo-tower",
  title: "Todo tower",
  category: "Lists & gestures",
  interaction: "Press",
  description: "Tasks stacked like bricks: new ones drop onto the tower with a bounce, and pressing a brick ticks it off and lets the bricks above settle into the gap.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
    { name: "wobble", label: "Wobble", type: "range", min: 0, max: 4, step: 0.5, default: 1.5, unit: "°" },
    { name: "max", label: "Tower height", type: "range", min: 2, max: 4, default: 4 },
  ],
};

export default function Demo({ bounce, wobble, max }: { bounce: number; wobble: number; max: number }) {
  return <TodoTower bounce={bounce} wobble={wobble} max={max} />;
}
