import type { BlockMeta } from "@/gallery/types";
import { ImageAccordion } from "@/blocks/image-accordion";

export const meta: BlockMeta = {
  slug: "image-accordion",
  title: "Image accordion",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "A row of picture strips; the one under the pointer widens with a spring, its scene settles into view and a caption slides up.",
  controls: [
    { name: "expandRatio", label: "Open width", type: "range", min: 2, max: 8, step: 0.5, default: 4, unit: "×" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "gap", label: "Gap", type: "range", min: 0, max: 16, default: 6, unit: "px" },
  ],
};

export default function Demo({ expandRatio, corner, gap }: { expandRatio: number; corner: number; gap: number }) {
  return (
    <div className="w-full max-w-lg">
      <ImageAccordion expandRatio={expandRatio} corner={corner} gap={gap} height={200} />
    </div>
  );
}
