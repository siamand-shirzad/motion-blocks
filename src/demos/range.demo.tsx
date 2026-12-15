import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { RangeSlider } from "@/blocks/range";

export const meta: BlockMeta = {
  slug: "range",
  title: "Range",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A two-thumb slider for choosing a span. Press the track to pull the nearer thumb over; a value bubble rides above the thumb while you drag.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "step", label: "Step", type: "range", min: 5, max: 50, step: 5, default: 10, unit: "$" },
    { name: "minGap", label: "Minimum gap", type: "range", min: 0, max: 200, step: 10, default: 50, unit: "$" },
    { name: "bubbles", label: "Value bubbles", type: "boolean", default: true },
  ],
};

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

export default function Demo({ bounce, step, minGap, bubbles }: { bounce: number; step: number; minGap: number; bubbles: boolean }) {
  const [price, setPrice] = useState<[number, number]>([120, 480]);
  return (
    <div className="flex w-full max-w-xs flex-col gap-2">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">Price</span>
        <span dir="ltr" className="text-muted-foreground tabular-nums">
          {usd(price[0])} – {usd(price[1])}
        </span>
      </div>
      <RangeSlider value={price} onChange={setPrice} min={0} max={800} step={step} minGap={minGap} bounce={bounce} bubbles={bubbles} format={usd} label="Price" />
      <p className="text-xs text-muted-foreground">38 sofas match</p>
    </div>
  );
}
