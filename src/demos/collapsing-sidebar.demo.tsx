import type { BlockMeta } from "@/gallery/types";
import { CollapsingSidebar } from "@/blocks/collapsing-sidebar";

export const meta: BlockMeta = {
  slug: "collapsing-sidebar",
  title: "Collapsing sidebar",
  category: "Navigation & layout",
  interaction: "Press",
  description: "An app shell whose sidebar folds down to an icon rail. The width springs, labels blur away, and collapsed icons name themselves in tooltips.",
  controls: [
    { name: "expandedWidth", label: "Open width", type: "range", min: 160, max: 240, default: 196, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ expandedWidth, bounce, corner }: { expandedWidth: number; bounce: number; corner: number }) {
  return (
    <div className="w-full max-w-md">
      <CollapsingSidebar expandedWidth={expandedWidth} bounce={bounce} corner={corner}>
        <div className="flex flex-col gap-2.5" aria-hidden>
          <div className="grid grid-cols-2 gap-2">
            <div className="h-14 rounded-lg bg-muted" />
            <div className="h-14 rounded-lg bg-accent" />
          </div>
          <div className="h-2 w-4/5 rounded-full bg-muted" />
          <div className="h-2 w-3/5 rounded-full bg-muted" />
          <div className="h-2 w-2/3 rounded-full bg-muted" />
          <div className="h-16 rounded-lg border border-dashed" />
        </div>
      </CollapsingSidebar>
    </div>
  );
}
