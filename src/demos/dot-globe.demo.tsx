import type { BlockMeta } from "@/gallery/types";
import { DotGlobe } from "@/blocks/dot-globe";

export const meta: BlockMeta = {
  slug: "dot-globe",
  title: "Dot globe",
  category: "Data & charts",
  interaction: "Drag",
  description: "A sphere of evenly spaced dots that idles on its own. Drag to spin it, flick it to coast, or use the arrow keys.",
  controls: [
    { name: "density", label: "Dots", type: "range", min: 200, max: 2000, step: 50, default: 800 },
    { name: "dotSize", label: "Dot size", type: "range", min: 0.8, max: 3, step: 0.1, default: 1.6, unit: "px" },
    { name: "spin", label: "Idle spin", type: "range", min: 0, max: 100, default: 30 },
    { name: "scan", label: "Scan band", type: "boolean", default: true },
  ],
};

export default function Demo({ density, dotSize, spin, scan }: { density: number; dotSize: number; spin: number; scan: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <DotGlobe density={density} dotSize={dotSize} spin={spin} scan={scan} size={200} label="Network coverage globe" />
      <p className="text-xs text-muted-foreground">1,284 edge nodes online</p>
    </div>
  );
}
