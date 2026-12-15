import type { BlockMeta } from "@/gallery/types";
import { PathPanel } from "@/blocks/path-panel";

export const meta: BlockMeta = {
  slug: "path-panel",
  title: "Path panel",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A timing-curve editor: drag two handles to bend a cubic-bezier, watch a dot replay it, and read off the CSS value. Presets glide into place.",
  controls: [
    { name: "duration", label: "Preview", type: "range", min: 0.3, max: 2.4, step: 0.1, default: 1.2, unit: "s" },
    { name: "snap", label: "Snap step", type: "range", min: 0, max: 0.1, step: 0.01, default: 0.01 },
    { name: "grid", label: "Grid", type: "boolean", default: true },
  ],
};

export default function Demo({ duration, snap, grid }: { duration: number; snap: number; grid: boolean }) {
  return <PathPanel duration={duration} snap={snap} grid={grid} />;
}
