import type { BlockMeta } from "@/gallery/types";
import { RouteCovered } from "@/blocks/route-covered";

export const meta: BlockMeta = {
  slug: "route-covered",
  title: "Route covered",
  category: "Data & charts",
  interaction: "Drag",
  description: "A delivery route on a small map. Drag the van along the road to fill in the distance covered, tick off stops and update the ETA.",
  controls: [
    { name: "snap", label: "Snap to stops", type: "boolean", default: true },
    { name: "lineWidth", label: "Road width", type: "range", min: 2, max: 9, default: 5, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ snap, lineWidth, bounce }: { snap: boolean; lineWidth: number; bounce: number }) {
  return <RouteCovered snap={snap} lineWidth={lineWidth} bounce={bounce} />;
}
