import { useState } from "react";
import { BatteryLow, Bell, Wifi } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { LiquidToggle } from "@/blocks/liq-toggle";

export const meta: BlockMeta = {
  slug: "liq-toggle",
  title: "Liquid toggle",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A switch whose knob moves like a bead of liquid: it squashes when pressed and a lazy droplet trails it across, merging back through a gooey neck.",
  controls: [
    { name: "viscosity", label: "Viscosity", type: "range", min: 0, max: 10, default: 4 },
    { name: "lag", label: "Lag", type: "range", min: 0, max: 100, default: 55 },
    { name: "size", label: "Size", type: "range", min: 44, max: 84, default: 60, unit: "px" },
  ],
};

const ROWS = [
  { id: "wifi", icon: Wifi, label: "Wi-Fi", hint: "Studio 5G" },
  { id: "notify", icon: Bell, label: "Notifications", hint: "Mentions and replies" },
  { id: "power", icon: BatteryLow, label: "Low Power Mode", hint: "Pauses background sync" },
];

export default function Demo({ viscosity, lag, size }: { viscosity: number; lag: number; size: number }) {
  const [state, setState] = useState<Record<string, boolean>>({ wifi: true, notify: false, power: false });
  return (
    <div className="flex w-full max-w-xs flex-col divide-y rounded-2xl border bg-card shadow-card">
      {ROWS.map(({ id, icon: Icon, label, hint }) => (
        <div key={id} className="flex items-center gap-3 px-4 py-3">
          <Icon className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{label}</p>
            <p className="truncate text-xs text-muted-foreground">{hint}</p>
          </div>
          <LiquidToggle checked={state[id]} onCheckedChange={(v) => setState((s) => ({ ...s, [id]: v }))} viscosity={viscosity} lag={lag} size={size} label={label} />
        </div>
      ))}
    </div>
  );
}
