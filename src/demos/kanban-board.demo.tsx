import type { BlockMeta } from "@/gallery/types";
import { KanbanBoard } from "@/blocks/kanban-board";

export const meta: BlockMeta = {
  slug: "kanban-board",
  title: "Kanban board",
  category: "app-components",
  interaction: "Drag",
  layout: "wide",
  description: "A planning board: drag cards between columns and the others part to make room, or pick one up with Space and move it with the arrow keys. Columns can carry a work-in-progress limit.",
  controls: [
    { name: "tilt", label: "Lift tilt", type: "range", min: 0, max: 10, default: 3, unit: "°" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "compact", label: "Compact", type: "boolean", default: true },
    { name: "columnWidth", label: "Column width", type: "range", min: 200, max: 320, default: 236, unit: "px" },
  ],
};

export default function Demo({ tilt, bounce, compact, columnWidth }: { tilt: number; bounce: number; compact: boolean; columnWidth: number }) {
  return <KanbanBoard tilt={tilt} bounce={bounce} compact={compact} columnWidth={columnWidth} className="max-w-5xl self-start" />;
}
