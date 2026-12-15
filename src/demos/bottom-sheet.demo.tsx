import type { BlockMeta } from "@/gallery/types";
import { BottomSheet } from "@/blocks/bottom-sheet";

export const meta: BlockMeta = {
  slug: "bottom-sheet",
  title: "Bottom sheet",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "A Liquid Glass sheet with detents. Drag or flick the header; it projects your flick to the nearest detent, rubber-bands past the top and dismisses on a hard flick down.",
  controls: [
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 600, default: 380 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "rubber", label: "Rubber band", type: "range", min: 0.2, max: 1, step: 0.05, default: 0.55 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 22, unit: "px" },
  ],
};

export default function Demo({ stiffness, bounce, rubber, refraction }: { stiffness: number; bounce: number; rubber: number; refraction: number }) {
  return <BottomSheet stiffness={stiffness} bounce={bounce} rubber={rubber} refraction={refraction} detents={[0.32, 0.6, 0.92]} />;
}
