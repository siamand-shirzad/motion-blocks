import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { Gauge } from "@/blocks/gauge";

export const meta: BlockMeta = {
  slug: "gauge",
  title: "Gauge",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A dial you drag around to set a value, with a springy arc and optional green-to-red zones. Arrow keys step it too.",
  controls: [
    { name: "sweep", label: "Sweep", type: "range", min: 120, max: 300, default: 240, unit: "°" },
    { name: "thickness", label: "Thickness", type: "range", min: 6, max: 24, default: 14, unit: "px" },
    { name: "zones", label: "Zones", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ sweep, thickness, zones, bounce }: { sweep: number; thickness: number; zones: boolean; bounce: number }) {
  const [cpu, setCpu] = useState(64);
  return (
    <div className="flex flex-col items-center gap-1">
      <Gauge value={cpu} onChange={setCpu} label="CPU limit" sweep={sweep} thickness={thickness} zones={zones} bounce={bounce} />
      <p className="text-xs text-muted-foreground">{cpu >= 85 ? "Throttling likely under load" : "Drag the dial to set a limit"}</p>
    </div>
  );
}
