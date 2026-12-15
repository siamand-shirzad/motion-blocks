import type { BlockMeta } from "@/gallery/types";
import { ResizeFrame } from "@/blocks/resize-frame";

export const meta: BlockMeta = {
  slug: "resize-frame",
  title: "Resize frame",
  category: "Navigation & layout",
  interaction: "Drag",
  description: "A responsive preview you resize by its edges or corner. A live badge reads the viewport size, the page reflows at breakpoints, and the width can snap to a device.",
  controls: [
    { name: "showSize", label: "Size badge", type: "boolean", default: true },
    { name: "snap", label: "Snap to devices", type: "boolean", default: true },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 12, unit: "px" },
  ],
};

export default function Demo({ showSize, snap, corner }: { showSize: boolean; snap: boolean; corner: number }) {
  return (
    <div className="w-full max-w-lg">
      <ResizeFrame showSize={showSize} snap={snap} corner={corner} />
    </div>
  );
}
