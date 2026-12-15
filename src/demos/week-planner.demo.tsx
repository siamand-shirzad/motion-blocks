import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { WeekPlanner, type PlannerTask } from "@/blocks/week-planner";

export const meta: BlockMeta = {
  slug: "week-planner",
  title: "Week planner",
  category: "App components",
  interaction: "Drag",
  layout: "wide",
  description: "A week board with a column per day. Drag a task to another day, or focus it and use the arrow keys. Today is highlighted and each day has a quick-add field.",
  controls: [
    { name: "weekdaysOnly", label: "Weekdays only", type: "boolean", default: true },
    { name: "weekStartsOn", label: "Week starts on", type: "select", options: ["Monday", "Sunday", "Saturday"], default: "Monday" },
    { name: "tilt", label: "Lift tilt", type: "range", min: 0, max: 8, step: 0.5, default: 2, unit: "°" },
  ],
};

const iso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const seed = (): PlannerTask[] => {
  // Spread across the current weekday so there is always something on and around today.
  const dow = (new Date().getDay() + 6) % 7; // 0 = Monday
  const at = (n: number) => iso(n - dow);
  return [
    { id: "a", title: "Confirm drywall delivery for Harbor Lofts", day: at(0), tag: "ops", assignee: "MK", done: true },
    { id: "b", title: "Send revised quote, 60 mm studs", day: at(0), tag: "sales", assignee: "JR" },
    { id: "c", title: "Reorder suspended ceiling grid", day: at(1), tag: "ops", assignee: "AL" },
    { id: "d", title: "Photograph samples for price list", day: at(1), tag: "design", assignee: "NS" },
    { id: "e", title: "Walk the Linden Street site", day: at(2), tag: "sales", assignee: "JR" },
    { id: "f", title: "Fix rounding on invoice totals", day: at(2), tag: "build", assignee: "TW" },
    { id: "g", title: "Cycle count, aisle 4", day: at(3), tag: "ops", assignee: "MK" },
    { id: "h", title: "Draft Q1 promo flyer", day: at(4), tag: "design", assignee: "NS" },
    { id: "i", title: "Review open purchase orders", day: at(4), tag: "ops", assignee: "AL" },
  ];
};

export default function Demo({ weekdaysOnly, weekStartsOn, tilt }: { weekdaysOnly: boolean; weekStartsOn: string; tilt: number }) {
  const [tasks, setTasks] = useState(seed);
  const start = weekStartsOn === "Sunday" ? 0 : weekStartsOn === "Saturday" ? 6 : 1;
  return (
    <div className="w-full max-w-4xl">
      <WeekPlanner tasks={tasks} onChange={setTasks} weekdaysOnly={weekdaysOnly} weekStartsOn={start} tilt={tilt} />
    </div>
  );
}
