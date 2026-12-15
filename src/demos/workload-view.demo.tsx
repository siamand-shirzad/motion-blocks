import type { BlockMeta } from "@/gallery/types";
import { WorkloadView, type WorkloadMember } from "@/blocks/workload-view";

export const meta: BlockMeta = {
  slug: "workload-view",
  title: "Workload view",
  category: "App components",
  interaction: "Hover",
  layout: "wide",
  description: "Team workload bars split by project against each person's capacity. Overloaded people get a hatched stretch and a hand-off hint; hover a row for the breakdown.",
  controls: [
    { name: "defaultCapacity", label: "Weekly capacity", type: "range", min: 20, max: 48, step: 2, default: 40, unit: "h" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 160, default: 60, unit: "ms" },
    { name: "breakdown", label: "Hover breakdown", type: "boolean", default: true },
  ],
};

const MEMBERS: WorkloadMember[] = [
  { id: "1", name: "Maya Kline", role: "Warehouse lead", segments: [{ project: "Harbor Lofts", hours: 18 }, { project: "Restocking", hours: 14 }, { project: "Audits", hours: 12 }] },
  { id: "2", name: "Jonas Reyes", role: "Sales", segments: [{ project: "Harbor Lofts", hours: 10 }, { project: "Quotes", hours: 16 }, { project: "Linden St.", hours: 6 }] },
  { id: "3", name: "Amira Lund", role: "Purchasing", capacity: 32, segments: [{ project: "Restocking", hours: 20 }, { project: "Quotes", hours: 6 }] },
  { id: "4", name: "Noah Sato", role: "Design", segments: [{ project: "Linden St.", hours: 12 }, { project: "Quotes", hours: 8 }] },
  { id: "5", name: "Tess Wolfe", role: "Engineering", segments: [{ project: "Audits", hours: 22 }, { project: "Harbor Lofts", hours: 18 }, { project: "Restocking", hours: 6 }] },
];

export default function Demo({ defaultCapacity, stagger, breakdown }: { defaultCapacity: number; stagger: number; breakdown: boolean }) {
  return (
    <div className="w-full max-w-2xl">
      <WorkloadView members={MEMBERS} defaultCapacity={defaultCapacity} stagger={stagger} breakdown={breakdown} />
    </div>
  );
}
