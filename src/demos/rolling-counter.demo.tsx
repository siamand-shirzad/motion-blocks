import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { RollingCounter } from "@/blocks/rolling-counter";

export const meta: BlockMeta = {
  slug: "rolling-counter",
  title: "Rolling counter",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "An odometer-style quantity input between − and +. Tap, hold to speed up, or drag the number and flick it; tap the number to type.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 120, default: 45, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ bounce, stagger, corner }: { bounce: number; stagger: number; corner: number }) {
  const [qty, setQty] = useState(128);
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs text-muted-foreground">Boxes of tiles</p>
      <RollingCounter value={qty} onChange={setQty} label="Boxes" bounce={bounce} stagger={stagger} corner={corner} />
    </div>
  );
}
