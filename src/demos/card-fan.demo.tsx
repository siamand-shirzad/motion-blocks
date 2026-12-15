import type { BlockMeta } from "@/gallery/types";
import { CardFan } from "@/blocks/card-fan";

export const meta: BlockMeta = {
  slug: "card-fan",
  title: "Card fan",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "A pile of cards that opens into a hand when pressed; press a card to raise and choose it. Escape or Gather folds the hand back up.",
  controls: [
    { name: "spread", label: "Spread", type: "range", min: 4, max: 14, default: 10, unit: "°" },
    { name: "pivot", label: "Pivot", type: "range", min: 60, max: 400, default: 180, unit: "px" },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 40, default: 22, unit: "px" },
  ],
};

export default function Demo({ spread, pivot, lift }: { spread: number; pivot: number; lift: number }) {
  return <CardFan spread={spread} pivot={pivot} lift={lift} label="Themes" />;
}
