import type { BlockMeta } from "@/gallery/types";
import { GlassBubble } from "@/blocks/glass-bubble";

export const meta: BlockMeta = {
  slug: "glass-bubble",
  title: "Glass bubble",
  category: "Text & effects",
  interaction: "Drag",
  description: "A wobbly drop of liquid glass you drag over content to magnify it. It stretches when you move fast and jiggles back to round.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 56, max: 128, default: 84, unit: "px" },
    { name: "magnify", label: "Magnify", type: "range", min: 1, max: 2.6, step: 0.1, default: 1.6, unit: "×" },
    { name: "squish", label: "Squish", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ size, magnify, squish }: { size: number; magnify: number; squish: number }) {
  return <GlassBubble size={size} magnify={magnify} squish={squish} />;
}
