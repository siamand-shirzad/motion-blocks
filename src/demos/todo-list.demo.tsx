import type { BlockMeta } from "@/gallery/types";
import { TodoList } from "@/blocks/todo-list";

export const meta: BlockMeta = {
  slug: "todo-list",
  title: "Todo list",
  category: "Lists & gestures",
  interaction: "Type",
  description: "Add a task, drag open rows to reorder, and check one to strike it through and file it under Done.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return <TodoList bounce={bounce} />;
}
