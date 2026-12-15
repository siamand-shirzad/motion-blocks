import { useState } from "react";
import { Ban, FilePen, FileText, Inbox } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { SegmentedControl } from "@/blocks/segmented-control";

export const meta: BlockMeta = {
  slug: "segmented-control",
  title: "Segmented control",
  category: "App components",
  interaction: "Press",
  description: "Mutually exclusive options with a raised pill that springs to the selection. Icons and counts are optional; arrows and Home/End work from the keyboard.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "corner", label: "Corner", type: "range", min: 4, max: 22, default: 10, unit: "px" },
    { name: "icons", label: "Icons", type: "boolean", default: true },
    { name: "counts", label: "Counts", type: "boolean", default: true },
  ],
};

const FILTERS = [
  { value: "all", label: "All", icon: <Inbox />, count: 128 },
  { value: "draft", label: "Drafts", icon: <FilePen />, count: 12 },
  { value: "issued", label: "Issued", icon: <FileText />, count: 96 },
  { value: "cancelled", label: "Cancelled", icon: <Ban />, count: 20 },
];

export default function Demo({ bounce, corner, icons, counts }: { bounce: number; corner: number; icons: boolean; counts: boolean }) {
  const [filter, setFilter] = useState("all");
  const [range, setRange] = useState("month");
  const items = FILTERS.map((f) => ({ value: f.value, label: f.label, icon: icons ? f.icon : undefined, count: counts ? f.count : undefined }));
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <SegmentedControl ariaLabel="Invoice status" items={items} value={filter} onValueChange={setFilter} bounce={bounce} corner={corner} />
      <SegmentedControl
        ariaLabel="Report range"
        size="sm"
        stretch
        items={[{ value: "week", label: "7 days" }, { value: "month", label: "30 days" }, { value: "quarter", label: "90 days" }, { value: "year", label: "Year" }]}
        value={range}
        onValueChange={setRange}
        bounce={bounce}
        corner={corner}
        className="max-w-72"
      />
    </div>
  );
}
