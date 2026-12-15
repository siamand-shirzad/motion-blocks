import type { BlockMeta } from "@/gallery/types";
import { PageRipple } from "@/blocks/page-ripple";

export const meta: BlockMeta = {
  slug: "page-ripple",
  title: "Page ripple",
  category: "Text & effects",
  interaction: "Press",
  description: "A launcher grid where every press sends a ring across the page and nudges each tile as the wave passes. Use it to make a tap feel physical.",
  controls: [
    { name: "speed", label: "Wave speed", type: "range", min: 300, max: 2000, step: 50, default: 900, unit: "px/s" },
    { name: "strength", label: "Strength", type: "range", min: 0, max: 100, default: 55 },
    { name: "rings", label: "Rings", type: "range", min: 1, max: 3, default: 2 },
  ],
};

export default function Demo({ speed, strength, rings }: { speed: number; strength: number; rings: number }) {
  return <PageRipple className="w-[19rem]" speed={speed} strength={strength} rings={rings} />;
}
