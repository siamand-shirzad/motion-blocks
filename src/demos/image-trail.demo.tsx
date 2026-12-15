import type { BlockMeta } from "@/gallery/types";
import { ImageTrail } from "@/blocks/image-trail";

export const meta: BlockMeta = {
  slug: "image-trail",
  title: "Image trail",
  category: "Media & players",
  interaction: "Hover",
  description: "A board that drops a trail of photographs behind the pointer, each popping in with a twist and sinking away. Good for portfolio and travel heroes.",
  controls: [
    { name: "spacing", label: "Spacing", type: "range", min: 20, max: 140, default: 56, unit: "px" },
    { name: "lifetime", label: "Lifetime", type: "range", min: 300, max: 2500, step: 50, default: 900, unit: "ms" },
    { name: "size", label: "Size", type: "range", min: 48, max: 120, default: 72, unit: "px" },
    { name: "tilt", label: "Tilt", type: "range", min: 0, max: 30, default: 14, unit: "°" },
  ],
};

export default function Demo({ spacing, lifetime, size, tilt }: { spacing: number; lifetime: number; size: number; tilt: number }) {
  return <ImageTrail className="w-[20rem] max-w-full" spacing={spacing} lifetime={lifetime} size={size} tilt={tilt} />;
}
