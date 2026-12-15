import type { BlockMeta } from "@/gallery/types";
import { Light, type LightTint } from "@/blocks/light";

export const meta: BlockMeta = {
  slug: "light",
  title: "Light",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "Feature cards lit by one soft lamp that follows the pointer, washing across neighbouring cards and catching their borders at once.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 80, max: 400, default: 180, unit: "px" },
    { name: "intensity", label: "Intensity", type: "range", min: 0, max: 100, default: 60 },
    { name: "tint", label: "Tint", type: "select", options: ["primary", "chart-2", "chart-4", "warning"], default: "primary" },
  ],
};

export default function Demo({ radius, intensity, tint }: { radius: number; intensity: number; tint: string }) {
  return <Light className="w-[20rem] max-w-full" radius={radius} intensity={intensity} tint={tint as LightTint} />;
}
