import type { BlockMeta } from "@/gallery/types";
import { UptimeBars } from "@/blocks/uptime-bars";

export const meta: BlockMeta = {
  slug: "uptime-bars",
  title: "Uptime bars",
  category: "Feedback & status",
  interaction: "Hover",
  description: "A status-page history with one bar per day. Hover or arrow through the days to see uptime and incidents.",
  controls: [
    { name: "count", label: "Days", type: "range", min: 14, max: 90, default: 60 },
    { name: "gap", label: "Gap", type: "range", min: 0, max: 6, default: 3, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 6, default: 3, unit: "px" },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ count, gap, corner, lift }: { count: number; gap: number; corner: number; lift: number }) {
  return <UptimeBars name="Public API" count={count} gap={gap} corner={corner} lift={lift} />;
}
