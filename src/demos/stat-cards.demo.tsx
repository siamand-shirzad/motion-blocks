import type { BlockMeta } from "@/gallery/types";
import { StatCards } from "@/blocks/stat-cards";

export const meta: BlockMeta = {
  slug: "stat-cards",
  title: "Stat cards",
  category: "App components",
  interaction: "Hover",
  layout: "wide",
  description: "A dashboard KPI row: figures count up, trend pills compare with the previous period, and hovering lifts a card and scrubs its sparkline.",
  controls: [
    { name: "countUp", label: "Count-up", type: "range", min: 0, max: 2400, step: 100, default: 1100, unit: "ms" },
    { name: "lift", label: "Hover lift", type: "range", min: 0, max: 10, default: 3, unit: "px" },
    { name: "sparkline", label: "Sparkline", type: "boolean", default: true },
  ],
};

export default function Demo({ countUp, lift, sparkline }: { countUp: number; lift: number; sparkline: boolean }) {
  return <StatCards countUp={countUp} lift={lift} sparkline={sparkline} onSelect={() => {}} className="max-w-5xl" />;
}
