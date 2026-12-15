import type { BlockMeta } from "@/gallery/types";
import { OrbitCards } from "@/blocks/orbit-cards";

export const meta: BlockMeta = {
  slug: "orbit-cards",
  title: "Orbit cards",
  category: "Navigation & layout",
  interaction: "Drag",
  description: "A ring of cards circling in shallow 3D. Drag or flick to spin it and it settles with a card in front; arrow keys and the buttons step it too.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 60, max: 110, default: 110, unit: "px" },
    { name: "depth", label: "Depth", type: "range", min: 0, max: 100, default: 60 },
    { name: "snap", label: "Snap to card", type: "boolean", default: true },
  ],
};

export default function Demo({ radius, depth, snap }: { radius: number; depth: number; snap: boolean }) {
  return <OrbitCards radius={radius} depth={depth} snap={snap} label="Playlists" />;
}
