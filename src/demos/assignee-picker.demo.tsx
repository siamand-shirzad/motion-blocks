import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { AssigneePicker, type Person } from "@/blocks/assignee-picker";

export const meta: BlockMeta = {
  slug: "assignee-picker",
  title: "Assignee picker",
  category: "App components",
  interaction: "Type",
  description: "A multi-select people picker: an avatar stack trigger, search across teams, removable chips and full keyboard control.",
  controls: [
    { name: "maxStack", label: "Stack limit", type: "range", min: 1, max: 5, default: 3 },
    { name: "single", label: "Single select", type: "boolean", default: false },
  ],
};

const PEOPLE: Person[] = [
  { id: "mk", name: "Maya Kline", group: "Warehouse", role: "Warehouse lead" },
  { id: "dv", name: "Diego Vargas", group: "Warehouse", role: "Forklift operator" },
  { id: "jr", name: "Jonas Reyes", group: "Sales", role: "Account manager" },
  { id: "pb", name: "Priya Bhatt", group: "Sales", role: "Estimator" },
  { id: "al", name: "Amira Lund", group: "Purchasing", role: "Buyer" },
  { id: "ns", name: "Noah Sato", group: "Marketing", role: "Designer" },
  { id: "tw", name: "Tess Wolfe", group: "Engineering", role: "Developer" },
];

export default function Demo({ maxStack, single }: { maxStack: number; single: boolean }) {
  const [ids, setIds] = useState<string[]>(["mk", "jr"]);
  return (
    <div className="flex min-h-80 flex-col items-center gap-3 pt-2" key={String(single)}>
      <p className="text-xs text-muted-foreground">Task: Confirm the Harbor Lofts delivery</p>
      <AssigneePicker people={PEOPLE} value={single ? ids.slice(0, 1) : ids} onChange={setIds} maxStack={maxStack} single={single} placeholder="Assign someone" />
    </div>
  );
}
