import type { BlockMeta } from "@/gallery/types";
import { MagneticDots, type MagneticDotsMode } from "@/blocks/magnetic-dots";

export const meta: BlockMeta = {
  slug: "magnetic-dots",
  title: "Magnetic dots",
  category: "Text & effects",
  interaction: "Hover",
  description: "An even dot grid that bends toward (or away from) the pointer, the nearest dots swelling and glowing, then springing back into line.",
  controls: [
    { name: "spacing", label: "Spacing", type: "range", min: 10, max: 36, default: 18, unit: "px" },
    { name: "strength", label: "Strength", type: "range", min: 0, max: 100, default: 55 },
    { name: "radius", label: "Radius", type: "range", min: 40, max: 240, default: 110, unit: "px" },
    { name: "mode", label: "Mode", type: "select", options: ["attract", "repel"], default: "attract" },
  ],
};

export default function Demo({ spacing, strength, radius, mode }: { spacing: number; strength: number; radius: number; mode: string }) {
  return <MagneticDots className="w-[20rem] max-w-full" spacing={spacing} strength={strength} radius={radius} mode={mode as MagneticDotsMode} />;
}
