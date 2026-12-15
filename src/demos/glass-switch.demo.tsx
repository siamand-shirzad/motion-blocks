import { useState } from "react";
import { BatteryLow, Bluetooth, Wifi } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { GlassSwitch } from "@/blocks/glass-switch";

export const meta: BlockMeta = {
  slug: "glass-switch",
  title: "Glass switch",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The iOS 26 toggle: press and the thumb swells into a glass droplet you can drag, which stretches with speed and lands where its momentum points.",
  controls: [
    { name: "tone", label: "Tone", type: "select", options: ["success", "primary"], default: "success" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 60, default: 35, unit: "%" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
  ],
};

function Backdrop() {
  return (
    <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(140deg, var(--chart-2), var(--chart-1) 55%, var(--chart-4))" }}>
      <div className="absolute -end-8 -top-10 size-44 rounded-full opacity-80" style={{ background: "radial-gradient(circle, var(--chart-3), transparent 68%)" }} />
      <div className="absolute -bottom-16 -start-10 size-52 rounded-full opacity-70" style={{ background: "radial-gradient(circle, var(--chart-5), transparent 65%)" }} />
    </div>
  );
}

export default function Demo({ tone, bounce, lift, refraction }: { tone: "success" | "primary"; bounce: number; lift: number; refraction: number }) {
  const [state, setState] = useState({ wifi: true, bluetooth: false, saver: false });
  const rows = [
    { key: "wifi" as const, label: "Wi-Fi", hint: "Home Studio 5G", Icon: Wifi },
    { key: "bluetooth" as const, label: "Bluetooth", hint: state.bluetooth ? "AirPods Pro" : "Off", Icon: Bluetooth },
    { key: "saver" as const, label: "Low Power Mode", hint: "Battery 23%", Icon: BatteryLow },
  ];
  return (
    <div className="relative isolate flex h-60 w-80 max-w-full items-center justify-center overflow-hidden rounded-3xl p-4">
      <Backdrop />
      <ul
        className="relative w-full divide-y divide-foreground/10 rounded-3xl px-4 shadow-raised"
        style={{ background: "color-mix(in oklch, var(--card) 55%, transparent)", backdropFilter: "blur(18px) saturate(1.8)", WebkitBackdropFilter: "blur(18px) saturate(1.8)" }}
      >
        {rows.map(({ key, label, hint, Icon }) => (
          <li key={key} className="flex items-center gap-3 py-1.5">
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-tight">{label}</p>
              <p className="truncate text-xs text-muted-foreground">{hint}</p>
            </div>
            <GlassSwitch
              label={label}
              checked={state[key]}
              onCheckedChange={(v) => setState((s) => ({ ...s, [key]: v }))}
              tone={tone}
              bounce={bounce}
              lift={lift}
              refraction={refraction}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
