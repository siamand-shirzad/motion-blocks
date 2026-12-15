import type { BlockMeta } from "@/gallery/types";
import { PagePeel } from "@/blocks/page-peel";

export const meta: BlockMeta = {
  slug: "page-peel",
  title: "Page peel",
  category: "Cards & surfaces",
  interaction: "Drag",
  description: "A card with a dog-eared corner that peels back like a sticker to reveal a reward underneath. The crease follows your finger; peel far enough and it comes off.",
  controls: [
    { name: "threshold", label: "Threshold", type: "range", min: 20, max: 90, default: 45, unit: "%" },
    { name: "curl", label: "Dog-ear", type: "range", min: 0, max: 48, default: 22, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ threshold, curl, bounce }: { threshold: number; curl: number; bounce: number }) {
  return <PagePeel threshold={threshold} curl={curl} bounce={bounce} />;
}
