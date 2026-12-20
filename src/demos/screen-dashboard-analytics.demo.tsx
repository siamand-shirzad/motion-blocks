import type { BlockMeta } from "@/gallery/types";
import { ScreenDashboardAnalytics } from "@/blocks/screen-dashboard-analytics";

export const meta: BlockMeta = {
  slug: "screen-dashboard-analytics",
  title: "Analytics dashboard",
  category: "app-screens",
  interaction: "Hover",
  layout: "screen",
  description: "Sidebar, rolling-number KPI cards, an area chart with range tabs and a hover crosshair, top pages and traffic sources. Rail on tablet, tab bar on phone.",
  controls: [
    { name: "dense", label: "Dense", type: "boolean", default: false },
    { name: "accent", label: "Accent", type: "select", options: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"], default: "chart-1" },
  ],
};

export default function Demo({ dense, accent }: { dense: boolean; accent: "chart-1" | "chart-2" | "chart-3" | "chart-4" | "chart-5" }) {
  return <ScreenDashboardAnalytics dense={dense} accent={accent} />;
}
