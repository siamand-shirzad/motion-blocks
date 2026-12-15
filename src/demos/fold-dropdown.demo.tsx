import type { BlockMeta } from "@/gallery/types";
import { FoldDropdown } from "@/blocks/fold-dropdown";

export const meta: BlockMeta = {
  slug: "fold-dropdown",
  title: "Fold dropdown",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A dropdown that unfolds like a paper map: panels hinge open one by one, catching shade as they turn, and fold back up in reverse.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 140, default: 55, unit: "ms" },
    { name: "perspective", label: "Perspective", type: "range", min: 240, max: 1200, default: 520, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

const sorts = [
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most popular" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export default function Demo({ stagger, perspective, bounce }: { stagger: number; perspective: number; bounce: number }) {
  return (
    <div className="flex min-h-[15rem] items-start pt-2">
      <FoldDropdown options={sorts} defaultValue="popular" stagger={stagger} perspective={perspective} bounce={bounce} />
    </div>
  );
}
