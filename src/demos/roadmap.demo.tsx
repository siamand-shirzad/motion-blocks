import type { BlockMeta } from "@/gallery/types";
import { Roadmap } from "@/blocks/roadmap";

export const meta: BlockMeta = {
  slug: "roadmap",
  title: "Roadmap",
  category: "Data & charts",
  interaction: "Drag",
  description: "A compact Gantt timeline: drag a bar along the months to reschedule it and it springs onto the nearest month. Bars are sliders, so arrow keys move them too.",
  controls: [
    { name: "snap", label: "Snap", type: "select", options: ["month", "half", "off"], default: "month" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "today", label: "Today", type: "range", min: -1, max: 6, step: 0.1, default: 1.4 },
  ],
};

export default function Demo({ snap, bounce, today }: { snap: "month" | "half" | "off"; bounce: number; today: number }) {
  return <Roadmap snap={snap} bounce={bounce} today={today} />;
}
