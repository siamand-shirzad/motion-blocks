import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { HumidityDial } from "@/blocks/humidity";

export const meta: BlockMeta = {
  slug: "humidity",
  title: "Humidity dial",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A gauge for a humidifier's target: drag around the arc and a drop in the middle fills to match, with a note on whether the air will feel dry, comfortable or damp.",
  controls: [
    { name: "comfortMin", label: "Comfort from", type: "range", min: 30, max: 50, default: 40, unit: "%" },
    { name: "comfortMax", label: "Comfort to", type: "range", min: 50, max: 70, default: 60, unit: "%" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ comfortMin, comfortMax, bounce }: { comfortMin: number; comfortMax: number; bounce: number }) {
  const [target, setTarget] = useState(48);
  return (
    <div className="flex flex-col items-center gap-1">
      <HumidityDial value={target} onChange={setTarget} comfortMin={comfortMin} comfortMax={comfortMax} bounce={bounce} size={196} label="Bedroom target humidity" />
      <p className="text-xs text-muted-foreground">Bedroom · now 37%</p>
    </div>
  );
}
