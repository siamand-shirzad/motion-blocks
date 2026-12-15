import type { BlockMeta } from "@/gallery/types";
import { LargeTitle } from "@/blocks/large-title";

export const meta: BlockMeta = {
  slug: "large-title",
  title: "Large title",
  category: "iOS & Liquid Glass",
  interaction: "Scroll",
  description: "An iOS navigation bar whose large title collapses into the small centred one as you scroll. Pull past the top and the list rubber-bands while the title swells; flicks coast and bounce.",
  controls: [
    { name: "rubber", label: "Rubber band", type: "range", min: 0.2, max: 1, step: 0.05, default: 0.55 },
    { name: "stretch", label: "Title stretch", type: "range", min: 0, max: 0.3, step: 0.01, default: 0.12 },
    { name: "glide", label: "Glide", type: "range", min: 150, max: 700, step: 25, default: 325, unit: "ms" },
  ],
};

export default function Demo({ rubber, stretch, glide }: { rubber: number; stretch: number; glide: number }) {
  return <LargeTitle rubber={rubber} stretch={stretch} glide={glide} />;
}
