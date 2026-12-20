import type { BlockMeta } from "@/gallery/types";
import { ScreenDashboardOps } from "@/blocks/screen-dashboard-ops";

export const meta: BlockMeta = {
  slug: "screen-dashboard-ops",
  title: "Warehouse ops board",
  category: "app-screens",
  interaction: "Press",
  layout: "screen",
  description: "A live warehouse board: tap to move deliveries between columns (with undo), a ticking stock-movement feed you can pause, and alerts to acknowledge.",
  controls: [
    { name: "feedSpeed", label: "Feed interval", type: "range", min: 1000, max: 8000, step: 200, default: 3200, unit: "ms" },
    { name: "paused", label: "Start paused", type: "boolean", default: false },
  ],
};

export default function Demo({ feedSpeed, paused }: { feedSpeed: number; paused: boolean }) {
  return <ScreenDashboardOps key={String(paused)} feedSpeed={feedSpeed} paused={paused} />;
}
