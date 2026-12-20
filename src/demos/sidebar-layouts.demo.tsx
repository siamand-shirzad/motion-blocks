import type { BlockMeta } from "@/gallery/types";
import { SidebarLayouts, type NavLayout } from "@/blocks/sidebar-layouts";

export const meta: BlockMeta = {
  slug: "sidebar-layouts",
  title: "Sidebar layouts",
  category: "app-components",
  interaction: "Press",
  layout: "wide",
  description: "An app shell with six switchable navigation layouts: classic sidebar, icon rail, rail with panel, top bar, floating and compact. Your place is kept when you switch.",
  controls: [
    { name: "layout", label: "Layout", type: "select", options: ["classic", "rail", "rail-panel", "top", "floating", "compact"], default: "classic" },
    { name: "height", label: "Shell height", type: "range", min: 260, max: 440, step: 10, default: 340, unit: "px" },
  ],
};

export default function Demo({ layout, height }: { layout: NavLayout; height: number }) {
  return (
    <div className="w-full max-w-3xl">
      <SidebarLayouts key={layout} defaultLayout={layout} height={height} />
    </div>
  );
}
