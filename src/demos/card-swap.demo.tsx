import type { BlockMeta } from "@/gallery/types";
import { CardSwap } from "@/blocks/card-swap";

export const meta: BlockMeta = {
  slug: "card-swap",
  title: "Card swap",
  category: "Cards & surfaces",
  interaction: "Drag",
  description: "A stack of testimonial cards: drag the front one away and release to tuck it behind the others. Arrow keys and the buttons cycle the stack too.",
  controls: [
    { name: "offset", label: "Offset", type: "range", min: 4, max: 24, default: 12, unit: "px" },
    { name: "threshold", label: "Threshold", type: "range", min: 30, max: 180, default: 90, unit: "px" },
    { name: "tilt", label: "Tilt", type: "range", min: 0, max: 24, default: 10, unit: "°" },
  ],
};

export default function Demo({ offset, threshold, tilt }: { offset: number; threshold: number; tilt: number }) {
  return <CardSwap offset={offset} threshold={threshold} tilt={tilt} />;
}
