import type { BlockMeta } from "@/gallery/types";
import { MagneticLetters } from "@/blocks/magnetic-letters";

export const meta: BlockMeta = {
  slug: "magnetic-letters",
  title: "Magnetic letters",
  category: "Text & effects",
  interaction: "Hover",
  description: "A headline whose letters lean toward the pointer like filings near a magnet, each on its own spring. Use it for a playful hero line.",
  controls: [
    { name: "strength", label: "Strength", type: "range", min: 0, max: 100, default: 55 },
    { name: "radius", label: "Radius", type: "range", min: 60, max: 300, default: 140, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "text", label: "Text", type: "text", default: "Pull me closer" },
  ],
};

export default function Demo({ strength, radius, bounce, text }: { strength: number; radius: number; bounce: number; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 text-center">
      <MagneticLetters text={text || "Pull me closer"} strength={strength} radius={radius} bounce={bounce} as="h2" />
      <p className="text-xs text-muted-foreground">Hover the headline</p>
    </div>
  );
}
