import type { BlockMeta } from "@/gallery/types";
import { RubberList } from "@/blocks/rubber-list";

export const meta: BlockMeta = {
  slug: "rubber-list",
  title: "Rubber list",
  category: "iOS & Liquid Glass",
  interaction: "Scroll",
  description: "A scroll container with iOS physics everywhere: momentum that coasts and bounces, rubber-band overscroll, and springy rows that trail the one you grab like Messages bubbles.",
  controls: [
    { name: "rubber", label: "Rubber band", type: "range", min: 0.2, max: 1, step: 0.05, default: 0.55 },
    { name: "glide", label: "Glide", type: "range", min: 150, max: 700, step: 25, default: 325, unit: "ms" },
    { name: "springiness", label: "Springiness", type: "range", min: 0, max: 100, default: 55 },
  ],
};

export default function Demo({ rubber, glide, springiness }: { rubber: number; glide: number; springiness: number }) {
  return <RubberList rubber={rubber} glide={glide} springiness={springiness} />;
}
