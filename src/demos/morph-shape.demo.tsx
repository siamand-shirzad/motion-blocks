import type { BlockMeta } from "@/gallery/types";
import { MorphShape } from "@/blocks/morph-shape";

export const meta: BlockMeta = {
  slug: "morph-shape",
  title: "Morph shape",
  category: "Steppers & morphing",
  interaction: "Hover",
  description: "An SVG shape that melts between a circle, squircle, star, heart, blob and hexagon. Hover or focus a chip to preview it, press to keep it.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "points", label: "Points", type: "range", min: 16, max: 240, step: 8, default: 120 },
    { name: "roundness", label: "Roundness", type: "range", min: 0, max: 24, default: 10 },
  ],
};

export default function Demo({ bounce, points, roundness }: { bounce: number; points: number; roundness: number }) {
  return <MorphShape bounce={bounce} points={points} roundness={roundness} size={130} />;
}
