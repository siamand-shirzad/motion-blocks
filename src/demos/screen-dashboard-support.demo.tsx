import type { BlockMeta } from "@/gallery/types";
import { ScreenDashboardSupport } from "@/blocks/screen-dashboard-support";

export const meta: BlockMeta = {
  slug: "screen-dashboard-support",
  title: "Support desk dashboard",
  category: "app-screens",
  interaction: "Press",
  layout: "screen",
  description: "A live customer-support workspace with SLA counters, animated queue filters, ticket reader with reply & resolve actions, and on-shift agent load bars.",
  controls: [
    { name: "initialFilter", label: "Start filter", type: "select", options: ["all", "open", "urgent"], default: "all" },
  ],
};

export default function Demo({ initialFilter }: { initialFilter: "all" | "open" | "urgent" }) {
  return <ScreenDashboardSupport key={initialFilter} initialFilter={initialFilter} />;
}
