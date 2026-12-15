import type { BlockMeta } from "@/gallery/types";
import { Stories } from "@/blocks/stories";

export const meta: BlockMeta = {
  slug: "stories",
  title: "Stories",
  category: "Media & players",
  interaction: "Hover",
  description: "A row of story rings; hover or focus one and it grows in place into a playing preview with segment bars. Watched stories turn their ring grey. Tap to preview on touch.",
  controls: [
    { name: "duration", label: "Segment time", type: "range", min: 800, max: 5000, step: 100, default: 2200, unit: "ms" },
    { name: "size", label: "Avatar size", type: "range", min: 28, max: 40, default: 38, unit: "px" },
    { name: "ring", label: "Ring", type: "range", min: 1, max: 4, step: 0.5, default: 2.5, unit: "px" },
  ],
};

export default function Demo({ duration, size, ring }: { duration: number; size: number; ring: number }) {
  return <Stories duration={duration} size={size} ring={ring} />;
}
