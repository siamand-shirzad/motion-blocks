import type { BlockMeta } from "@/gallery/types";
import { GlassLens } from "@/blocks/glass-lens";

export const meta: BlockMeta = {
  slug: "glass-lens",
  title: "Glass lens",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "A draggable droplet of Liquid Glass that magnifies what it floats over. It wobbles as it moves, coasts when flicked and bounces softly off the edges.",
  controls: [
    { name: "zoom", label: "Zoom", type: "range", min: 1, max: 3, step: 0.1, default: 1.8, unit: "×" },
    { name: "size", label: "Size", type: "range", min: 72, max: 150, default: 104, unit: "px" },
    { name: "wobble", label: "Wobble", type: "range", min: 0, max: 100, default: 50 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 80, default: 36, unit: "px" },
  ],
};

export default function Demo({ zoom, size, wobble, refraction }: { zoom: number; size: number; wobble: number; refraction: number }) {
  return (
    <div className="w-80 max-w-full overflow-hidden rounded-3xl border shadow-card">
      <GlassLens zoom={zoom} size={size} wobble={wobble} refraction={refraction} className="h-60" />
    </div>
  );
}
