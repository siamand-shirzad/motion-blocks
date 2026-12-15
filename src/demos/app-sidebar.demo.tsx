import type { BlockMeta } from "@/gallery/types";
import { AppSidebar } from "@/blocks/app-sidebar";

export const meta: BlockMeta = {
  slug: "app-sidebar",
  title: "App sidebar",
  category: "App components",
  interaction: "Press",
  layout: "wide",
  description: "An admin app's navigation: grouped links with badges, collapsible sections, a gliding active pill and a user menu. It folds into an icon rail with tooltips (⌘B) and becomes a drawer in narrow containers.",
  controls: [
    { name: "variant", label: "Variant", type: "select", options: ["inset", "flush"], default: "inset" },
    { name: "collapsed", label: "Start collapsed", type: "boolean", default: false },
    { name: "showBadges", label: "Badges", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 15 },
  ],
};

export default function Demo({ variant, collapsed, showBadges, bounce }: { variant: "inset" | "flush"; collapsed: boolean; showBadges: boolean; bounce: number }) {
  return (
    <div className="h-[24rem] w-full max-w-5xl">
      <AppSidebar key={String(collapsed)} variant={variant} defaultCollapsed={collapsed} showBadges={showBadges} bounce={bounce} />
    </div>
  );
}
