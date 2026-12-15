import { Globe, Layers, ShieldCheck, Zap } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { EdgeLight } from "@/blocks/edge-light";

export const meta: BlockMeta = {
  slug: "edge-light",
  title: "Edge light",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "Cards whose borders catch light from the pointer: a soft glow slides along the nearest edge, so a grid lights up wherever you move.",
  controls: [
    { name: "radius", label: "Light size", type: "range", min: 60, max: 320, default: 160, unit: "px" },
    { name: "intensity", label: "Intensity", type: "range", min: 10, max: 100, default: 80 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 18, unit: "px" },
  ],
};

const FEATURES = [
  { icon: Zap, title: "Instant deploys", body: "Live in 12 seconds." },
  { icon: ShieldCheck, title: "SOC 2 ready", body: "Audited every year." },
  { icon: Globe, title: "Edge network", body: "38 regions worldwide." },
  { icon: Layers, title: "Preview builds", body: "One per pull request." },
];

export default function Demo({ radius, intensity, corner }: { radius: number; intensity: number; corner: number }) {
  return (
    <div className="grid w-full max-w-md grid-cols-2 gap-3">
      {FEATURES.map(({ icon: Icon, title, body }) => (
        <EdgeLight key={title} radius={radius} intensity={intensity} corner={corner}>
          <a href="#features" onClick={(e) => e.preventDefault()} className="flex flex-col gap-2 p-4 focus-visible:outline-none" style={{ borderRadius: corner }}>
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon className="size-4" />
            </span>
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-xs text-muted-foreground">{body}</span>
          </a>
        </EdgeLight>
      ))}
    </div>
  );
}
