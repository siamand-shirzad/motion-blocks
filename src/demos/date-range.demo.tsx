import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { DateRange, type DateRangeValue } from "@/blocks/date-range";

export const meta: BlockMeta = {
  slug: "date-range",
  title: "Date range",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A one-month calendar for picking a range: the end pills glide to each new day and the days between wash in as a band. Hover previews the range before the second press.",
  controls: [
    { name: "weekStartsOn", label: "Week starts", type: "select", options: ["monday", "sunday"], default: "monday" },
    { name: "cellSize", label: "Row height", type: "range", min: 32, max: 44, default: 40, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

const nights = (r: DateRangeValue) => (r.start && r.end ? Math.round((r.end.getTime() - r.start.getTime()) / 864e5) : 0);

export default function Demo({ weekStartsOn, cellSize, bounce }: { weekStartsOn: string; cellSize: number; bounce: number }) {
  const [range, setRange] = useState<DateRangeValue>({ start: new Date(2026, 11, 18), end: new Date(2026, 11, 22) });
  const n = nights(range);
  return (
    <div className="flex flex-col items-center gap-2">
      <DateRange
        value={range}
        onChange={setRange}
        defaultMonth={new Date(2026, 11, 1)}
        weekStartsOn={weekStartsOn as "monday" | "sunday"}
        cellSize={cellSize}
        bounce={bounce}
      />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {n > 0 ? `Cabin stay · ${n} night${n === 1 ? "" : "s"}` : range.start ? "Now pick your check-out day" : "Pick your check-in day"}
      </p>
    </div>
  );
}
