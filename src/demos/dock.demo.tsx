import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { Dock } from "@/blocks/dock";

export const meta: BlockMeta = {
  slug: "dock",
  title: "Dock",
  category: "Navigation & layout",
  interaction: "Hover",
  description: "A desktop-style app dock whose icons swell in a smooth wave as the pointer sweeps past. Press an icon to launch it with a hop.",
  controls: [
    { name: "baseSize", label: "Icon size", type: "range", min: 30, max: 48, default: 38, unit: "px" },
    { name: "magnification", label: "Magnification", type: "range", min: 38, max: 84, default: 62, unit: "px" },
    { name: "distance", label: "Reach", type: "range", min: 50, max: 220, default: 110, unit: "px" },
  ],
};

export default function Demo({ baseSize, magnification, distance }: { baseSize: number; magnification: number; distance: number }) {
  const [last, setLast] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-center gap-6 pt-10">
      <Dock baseSize={baseSize} magnification={magnification} distance={distance} onLaunch={setLast} />
      <p className="h-4 text-xs text-muted-foreground" aria-live="polite">
        {last ? (last === "trash" ? "Trash is empty" : `Opened ${last[0].toUpperCase()}${last.slice(1)}`) : "Sweep across the dock"}
      </p>
    </div>
  );
}
