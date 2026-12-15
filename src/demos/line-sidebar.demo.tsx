import { useState } from "react";
import { ChartLine, FolderKanban, Inbox, LayoutDashboard, Settings } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { LineSidebar, type LineSidebarSection } from "@/blocks/line-sidebar";

export const meta: BlockMeta = {
  slug: "line-sidebar",
  title: "Line sidebar",
  category: "Navigation & layout",
  interaction: "Hover",
  description: "A minimal sidebar hung from a thin rail. A glowing segment glides to the item under the pointer and drifts back to the current page when you leave.",
  controls: [
    { name: "thickness", label: "Thickness", type: "range", min: 1, max: 4, default: 2, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "showIcons", label: "Icons", type: "boolean", default: true },
  ],
};

const SECTIONS: LineSidebarSection[] = [
  {
    title: "Acme Studio",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "inbox", label: "Inbox", icon: Inbox, count: 4 },
      { id: "projects", label: "Projects", icon: FolderKanban },
      { id: "reports", label: "Reports", icon: ChartLine },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function Demo({ thickness, bounce, showIcons }: { thickness: number; bounce: number; showIcons: boolean }) {
  const [page, setPage] = useState("inbox");
  return <LineSidebar sections={SECTIONS} value={page} onChange={setPage} thickness={thickness} bounce={bounce} showIcons={showIcons} />;
}
