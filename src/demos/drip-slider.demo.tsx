import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { DripSlider } from "@/blocks/drip-slider";

export const meta: BlockMeta = {
  slug: "drip-slider",
  title: "Drip slider",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A gooey slider: hold the thumb and a drop carrying the value oozes out below the track, sways after you, and is drawn back up when you let go.",
  controls: [
    { name: "viscosity", label: "Viscosity", type: "range", min: 2, max: 12, default: 6 },
    { name: "depth", label: "Drop depth", type: "range", min: 20, max: 48, default: 34, unit: "px" },
    { name: "sway", label: "Sway", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ viscosity, depth, sway }: { viscosity: number; depth: number; sway: number }) {
  const [milk, setMilk] = useState(30);
  return (
    <div className="flex w-full max-w-xs flex-col gap-1">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">Oat milk</span>
        <span dir="ltr" className="text-muted-foreground tabular-nums">{milk} ml</span>
      </div>
      <DripSlider value={milk} onChange={setMilk} min={0} max={120} step={5} viscosity={viscosity} depth={depth} sway={sway} label="Oat milk" format={(n) => `${n}`} />
      <p className="text-xs text-muted-foreground">Hold the thumb to see the drop.</p>
    </div>
  );
}
