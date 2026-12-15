import type { BlockMeta } from "@/gallery/types";
import { Tilt } from "@/blocks/tilt";

export const meta: BlockMeta = {
  slug: "tilt",
  title: "Tilt",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "A membership card that leans toward the pointer in 3D, with a glare that follows the cursor and layers that separate in depth.",
  controls: [
    { name: "maxTilt", label: "Max tilt", type: "range", min: 0, max: 30, default: 14, unit: "°" },
    { name: "glare", label: "Glare", type: "range", min: 0, max: 100, default: 55 },
    { name: "depth", label: "Depth", type: "range", min: 0, max: 60, default: 24, unit: "px" },
  ],
};

export default function Demo({ maxTilt, glare, depth }: { maxTilt: number; glare: number; depth: number }) {
  return <Tilt maxTilt={maxTilt} glare={glare} depth={depth} />;
}
