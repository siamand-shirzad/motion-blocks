import { useState } from "react";
import { Truck, Zap, Plane } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { MagnetSelect } from "@/blocks/magnet-select";

export const meta: BlockMeta = {
  slug: "magnet-select",
  title: "Magnet select",
  category: "Inputs & controls",
  interaction: "Select",
  description: "A segmented choice whose hover highlight is pulled into each option like a magnet, then springs the selection pill over on press.",
  controls: [
    { name: "strength", label: "Magnet", type: "range", min: 0, max: 100, default: 60 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "corner", label: "Corner", type: "range", min: 4, max: 22, default: 14, unit: "px" },
  ],
};

const options = [
  { value: "standard", label: "Standard", hint: "Free · 5 days", icon: Truck },
  { value: "express", label: "Express", hint: "$9 · 2 days", icon: Zap },
  { value: "air", label: "Next day", hint: "$24 · tomorrow", icon: Plane },
];

export default function Demo({ strength, bounce, corner }: { strength: number; bounce: number; corner: number }) {
  const [v, setV] = useState("express");
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs text-muted-foreground">Delivery speed</p>
      <MagnetSelect label="Delivery speed" options={options} value={v} onChange={setV} strength={strength} bounce={bounce} corner={corner} />
    </div>
  );
}
