import { Bell, BellRing } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { InkBloom } from "@/blocks/ink-bloom";

export const meta: BlockMeta = {
  slug: "ink-bloom",
  title: "Ink bloom",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A toggle button that floods with ink from the point you press, droplets merging as it spreads. Press again and the ink drains away.",
  controls: [
    { name: "duration", label: "Duration", type: "range", min: 250, max: 1400, step: 50, default: 650, unit: "ms" },
    { name: "droplets", label: "Droplets", type: "range", min: 0, max: 6, default: 4 },
    { name: "goo", label: "Goo", type: "range", min: 0, max: 100, default: 60 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 24, unit: "px" },
  ],
};

export default function Demo({ duration, droplets, goo, corner }: { duration: number; droplets: number; goo: number; corner: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">MK</span>
        <div className="text-start">
          <p className="text-sm font-semibold">Maya Kline</p>
          <p className="text-xs text-muted-foreground">Motion designer · 12.4k followers</p>
        </div>
      </div>
      <div className="flex gap-2">
        <InkBloom duration={duration} droplets={droplets} goo={goo} corner={corner} />
        <InkBloom duration={duration} droplets={droplets} goo={goo} corner={corner} label="Notify" pressedLabel="Notifying" icon={Bell} pressedIcon={BellRing} className="min-w-0 px-4" />
      </div>
    </div>
  );
}
