import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { GlideTip } from "@/blocks/glide-tip";

export const meta: BlockMeta = {
  slug: "glide-tip",
  title: "Glide tip",
  category: "Feedback & status",
  interaction: "Hover",
  description: "One tooltip for a whole toolbar: after the first hover it glides between buttons, resizing to each label instead of popping a new one.",
  controls: [
    { name: "delay", label: "First delay", type: "range", min: 0, max: 1000, step: 50, default: 400, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "placement", label: "Placement", type: "select", options: ["top", "bottom"], default: "top" },
  ],
};

export default function Demo({ delay, bounce, placement }: { delay: number; bounce: number; placement: "top" | "bottom" }) {
  const [last, setLast] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-center gap-4 py-10">
      <GlideTip delay={delay} bounce={bounce} placement={placement} onAction={setLast} />
      <p className="h-4 text-xs text-muted-foreground" aria-live="polite">{last ? `“${last}” pressed` : "Sweep across the toolbar"}</p>
    </div>
  );
}
