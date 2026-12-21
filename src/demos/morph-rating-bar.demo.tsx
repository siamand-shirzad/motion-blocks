import type { BlockMeta } from "@/gallery/types";
import { MorphRatingBar } from "@/blocks/morph-rating-bar";

export const meta: BlockMeta = {
  slug: "morph-rating-bar",
  title: "Morph rating bar",
  category: "steppers-morphing",
  section: "Morph",
  interaction: "Select",
  tags: ["rating", "stars", "feedback", "morph", "survey"],
  description: "A compact rating summary that expands into a five-star picker with plain-language labels and an optional note.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <MorphRatingBar bounce={bounce} corner={corner} />;
}
