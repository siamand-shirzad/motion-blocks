import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { DateRangePicker, type DateRange } from "@/blocks/date-range-picker";

export const meta: BlockMeta = {
  slug: "date-range-picker",
  title: "Date range picker",
  category: "app-components",
  interaction: "Press",
  description: "Pick a start and end day across one or two months, or use a quick range. The band previews under the pointer, and nothing changes until you apply.",
  controls: [
    { name: "months", label: "Months", type: "select", options: ["1", "2"], default: "2" },
    { name: "presets", label: "Presets", type: "boolean", default: true },
    { name: "weekStartsOn", label: "Week starts", type: "select", options: ["Sunday", "Monday"], default: "Sunday" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
  ],
};

const iso = (offset: number) => {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() + offset)).toISOString().slice(0, 10);
};

export default function Demo({ months, presets, weekStartsOn, bounce }: { months: "1" | "2"; presets: boolean; weekStartsOn: "Sunday" | "Monday"; bounce: number }) {
  const [range, setRange] = useState<DateRange | null>({ start: iso(-13), end: iso(0) });
  return (
    <div className="flex flex-col items-center gap-2">
      <DateRangePicker value={range} onChange={setRange} months={months === "1" ? 1 : 2} presets={presets} weekStartsOn={weekStartsOn === "Monday" ? 1 : 0} bounce={bounce} />
      <p className="text-xs text-muted-foreground">Sales report for the chosen period</p>
    </div>
  );
}
