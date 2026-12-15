import type { BlockMeta } from "@/gallery/types";
import { ScreenDashboardSales } from "@/blocks/screen-dashboard-sales";

export const meta: BlockMeta = {
  slug: "screen-dashboard-sales",
  title: "Sales dashboard",
  category: "App screens",
  interaction: "Hover",
  layout: "screen",
  description: "A building-supplies sales overview: counting KPIs, weekly revenue bars, a category donut, top customers, low-stock reorders and a filterable invoice table.",
  controls: [{ name: "collapsed", label: "Collapsed sidebar", type: "boolean", default: false }],
};

export default function Demo({ collapsed }: { collapsed: boolean }) {
  return <ScreenDashboardSales key={String(collapsed)} collapsed={collapsed} />;
}
