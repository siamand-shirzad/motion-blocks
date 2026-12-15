import type { BlockMeta } from "@/gallery/types";
import { PriceFlow } from "@/blocks/price-flow";

export const meta: BlockMeta = {
  slug: "price-flow",
  title: "Price flow",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "A pricing card whose price rolls like an odometer when you switch between monthly and yearly billing or change the number of seats.",
  controls: [
    { name: "discount", label: "Yearly discount", type: "range", min: 0, max: 50, default: 20, unit: "%" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 120, default: 40, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ discount, stagger, bounce }: { discount: number; stagger: number; bounce: number }) {
  return <PriceFlow discount={discount} stagger={stagger} bounce={bounce} />;
}
