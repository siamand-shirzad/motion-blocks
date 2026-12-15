import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { ElasticSlider } from "@/blocks/elastic-slider";

export const meta: BlockMeta = {
  slug: "elastic-slider",
  title: "Elastic slider",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A rubbery volume slider: drag past either end and the track stretches after you, then snaps back with a wobble when you let go.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 72, default: 36, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 55 },
    { name: "step", label: "Step", type: "range", min: 1, max: 20, default: 1 },
  ],
};

export default function Demo({ stretch, bounce, step }: { stretch: number; bounce: number; step: number }) {
  const [volume, setVolume] = useState(62);
  return (
    <div className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card">
      <div className="flex items-baseline justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">Late Night Tales</p>
          <p className="truncate text-xs text-muted-foreground">Living Room · AirPlay</p>
        </div>
        <span dir="ltr" className="text-xs text-muted-foreground tabular-nums">{volume}%</span>
      </div>
      <ElasticSlider value={volume} onChange={setVolume} stretch={stretch} bounce={bounce} step={step} label="Volume" />
    </div>
  );
}
