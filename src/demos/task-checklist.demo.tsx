import type { BlockMeta } from "@/gallery/types";
import { TaskChecklist, type ChecklistItem } from "@/blocks/task-checklist";

export const meta: BlockMeta = {
  slug: "task-checklist",
  title: "Task checklist",
  category: "app-components",
  interaction: "Press",
  description: "A nested checklist with a progress ring. Parents reflect their sub-items, Enter adds, and the grip handle drags to reorder.",
  controls: [
    { name: "ringSize", label: "Ring size", type: "range", min: 32, max: 64, default: 44, unit: "px" },
    { name: "nested", label: "Sub-items", type: "boolean", default: true },
  ],
};

const ITEMS: ChecklistItem[] = [
  {
    id: "1",
    text: "Prepare the Harbor Lofts delivery",
    done: false,
    children: [
      { id: "1a", text: "Pick 180 sheets of 12.5 mm board", done: true },
      { id: "1b", text: "Load studs and track", done: true },
      { id: "1c", text: "Print the goods issue", done: false },
    ],
  },
  { id: "2", text: "Confirm the truck booking", done: true },
  { id: "3", text: "Call the site foreman", done: false },
];

export default function Demo({ ringSize, nested }: { ringSize: number; nested: boolean }) {
  return (
    <div className="w-full max-w-sm">
      <TaskChecklist defaultItems={ITEMS} ringSize={ringSize} nested={nested} title="Delivery checklist" />
    </div>
  );
}
