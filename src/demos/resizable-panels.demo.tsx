import type { BlockMeta } from "@/gallery/types";
import { ResizablePanels } from "@/blocks/resizable-panels";

export const meta: BlockMeta = {
  slug: "resizable-panels",
  title: "Resizable panels",
  category: "Navigation & layout",
  interaction: "Drag",
  description: "Editor-style panes split by drag handles. Panes resist below their minimum and spring back or fold shut on release; double-click a handle to reset.",
  controls: [
    { name: "minSize", label: "Minimum", type: "range", min: 10, max: 30, default: 18, unit: "%" },
    { name: "collapsible", label: "Collapsible", type: "boolean", default: true },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ minSize, collapsible, corner }: { minSize: number; collapsible: boolean; corner: number }) {
  return (
    <div className="w-full max-w-xl">
      <ResizablePanels minSize={minSize} collapsible={collapsible} corner={corner} />
    </div>
  );
}
