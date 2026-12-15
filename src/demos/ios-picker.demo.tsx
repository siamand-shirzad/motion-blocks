import type { BlockMeta } from "@/gallery/types";
import { IosPicker } from "@/blocks/ios-picker";

export const meta: BlockMeta = {
  slug: "ios-picker",
  title: "iOS picker",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "The iOS wheel picker as real 3D drums. Drag or flick a column: it coasts, lands exactly on the row your flick was heading for, and rubber-bands past the ends.",
  controls: [
    { name: "curvature", label: "Curvature", type: "range", min: 0.15, max: 0.45, step: 0.01, default: 0.32 },
    { name: "rubber", label: "Rubber band", type: "range", min: 0.2, max: 1, step: 0.05, default: 0.55 },
    { name: "stiffness", label: "Stiffness", type: "range", min: 150, max: 600, default: 300 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 14, unit: "px" },
  ],
};

export default function Demo({ curvature, rubber, stiffness, refraction }: { curvature: number; rubber: number; stiffness: number; refraction: number }) {
  return <IosPicker curvature={curvature} rubber={rubber} stiffness={stiffness} refraction={refraction} />;
}
