import { useMemo } from "react";

import type { BlockMeta } from "@/gallery/types";
import { ActivityHeatmap, type HeatmapDay } from "@/blocks/activity-heatmap";

export const meta: BlockMeta = {
  slug: "activity-heatmap",
  title: "Activity heatmap",
  category: "app-components",
  interaction: "Hover",
  layout: "wide",
  description: "A yearly grid of daily activity with month labels, a legend and tooltips. Arrow keys walk the days.",
  controls: [
    { name: "weeks", label: "Weeks", type: "range", min: 12, max: 53, default: 53 },
    { name: "cell", label: "Cell size", type: "range", min: 8, max: 16, default: 12, unit: "px" },
    { name: "mondayFirst", label: "Monday first", type: "boolean", default: true },
  ],
};

// A seeded generator so the pattern is stable between renders: busy weekdays, quiet weekends, a few spikes.
function makeData(): HeatmapDay[] {
  let s = 7;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out: HeatmapDay[] = [];
  const d = new Date();
  for (let i = 0; i < 380; i++) {
    const day = new Date(d);
    day.setDate(d.getDate() - i);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const season = 0.6 + 0.4 * Math.sin(i / 38);
    const n = Math.round(rand() * (weekend ? 3 : 14) * season + (rand() > 0.96 ? 12 : 0));
    if (n > 0) out.push({ date: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`, count: n });
  }
  return out;
}

export default function Demo({ weeks, cell, mondayFirst }: { weeks: number; cell: number; mondayFirst: boolean }) {
  const data = useMemo(makeData, []);
  return <ActivityHeatmap data={data} weeks={weeks} cell={cell} mondayFirst={mondayFirst} unit="orders" />;
}
