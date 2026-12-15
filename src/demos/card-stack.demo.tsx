import type { BlockMeta } from "@/gallery/types";
import { CardStack } from "@/blocks/card-stack";

export const meta: BlockMeta = {
  slug: "card-stack",
  title: "Card stack",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "A wallet of cards in a tidy pile that fans upward on hover or focus; press a card to bring it to the front. On touch, the first tap spreads the pile.",
  controls: [
    { name: "spread", label: "Spread", type: "range", min: 20, max: 60, default: 44, unit: "px" },
    { name: "peek", label: "Peek", type: "range", min: 4, max: 20, default: 10, unit: "px" },
    { name: "tilt", label: "Tilt", type: "range", min: 0, max: 10, default: 3, unit: "°" },
  ],
};

export default function Demo({ spread, peek, tilt }: { spread: number; peek: number; tilt: number }) {
  return <CardStack spread={spread} peek={peek} tilt={tilt} />;
}
