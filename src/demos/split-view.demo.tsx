import type { BlockMeta } from "@/gallery/types";
import { SplitView } from "@/blocks/split-view";

export const meta: BlockMeta = {
  slug: "split-view",
  title: "Split view",
  category: "Navigation & layout",
  interaction: "Drag",
  description: "Two apps side by side with a grabber between them. Drop it to spring to a third or a half, or drag to an edge to close one app.",
  controls: [
    { name: "snap", label: "Snap to thirds", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 14, unit: "px" },
  ],
};

export default function Demo({ snap, bounce, corner }: { snap: boolean; bounce: number; corner: number }) {
  return (
    <div className="w-full max-w-xl">
      <SplitView snap={snap} bounce={bounce} corner={corner} />
    </div>
  );
}
