import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { TaskTable, type TaskRow } from "@/blocks/task-table";

export const meta: BlockMeta = {
  slug: "task-table",
  title: "Task table",
  category: "app-components",
  interaction: "Press",
  layout: "wide",
  description: "A work table with in-place status menus, urgency-coloured due dates, priority flags, status filters with counts, search and sortable headers.",
  controls: [
    { name: "filters", label: "Filter row", type: "boolean", default: true },
    { name: "density", label: "Density", type: "select", options: ["comfortable", "compact"], default: "comfortable" },
  ],
};

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const SEED: TaskRow[] = [
  { id: "1", title: "Confirm gypsum board delivery window", project: "Harbor Lofts", assignee: "MK", status: "progress", priority: "urgent", due: day(0) },
  { id: "2", title: "Send revised quote for 60 mm studs", project: "Linden St.", assignee: "JR", status: "todo", priority: "high", due: day(-2) },
  { id: "3", title: "Reconcile supplier invoice 4821", project: "Accounts", assignee: "AL", status: "review", priority: "medium", due: day(1) },
  { id: "4", title: "Cycle count, aisle 4 and 5", project: "Warehouse", assignee: "MK", status: "todo", priority: "medium", due: day(3) },
  { id: "5", title: "Update price list for Q1", project: "Catalog", assignee: "NS", status: "progress", priority: "high", due: day(5) },
  { id: "6", title: "Photograph new ceiling tile range", project: "Catalog", assignee: "NS", status: "done", priority: "low", due: day(-1) },
  { id: "7", title: "Call back Westbrook Builders", project: "Sales", assignee: "JR", status: "todo", priority: "low", due: day(7) },
];

export default function Demo({ filters, density }: { filters: boolean; density: "comfortable" | "compact" }) {
  const [tasks, setTasks] = useState(SEED);
  return (
    <div className="w-full max-w-3xl">
      <TaskTable tasks={tasks} onChange={setTasks} filters={filters} density={density} />
    </div>
  );
}
