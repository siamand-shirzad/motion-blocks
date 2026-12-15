import type { BlockMeta } from "@/gallery/types";
import { HeatWord } from "@/blocks/heat-word";

export const meta: BlockMeta = {
  slug: "heat-word",
  title: "Heat word",
  category: "Text & effects",
  interaction: "Hover",
  description: "A word that warms up under the pointer: letters gain weight, glow and shift from amber to red, then slowly cool when you move away.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 40, max: 240, default: 110, unit: "px" },
    { name: "heat", label: "Heat speed", type: "range", min: 0, max: 100, default: 55 },
    { name: "cooling", label: "Cooling", type: "range", min: 0, max: 100, default: 35 },
    { name: "text", label: "Text", type: "text", default: "Overheated" },
  ],
};

export default function Demo({ radius, heat, cooling, text }: { radius: number; heat: number; cooling: number; text: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <HeatWord text={text || "Overheated"} radius={radius} heat={heat} cooling={cooling} />
      <p className="text-xs text-muted-foreground">Hold the pointer over a letter</p>
    </div>
  );
}
