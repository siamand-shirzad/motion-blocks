import type { BlockMeta } from "@/gallery/types";
import { MorphCardModal } from "@/blocks/morph-card-modal";

export const meta: BlockMeta = {
  slug: "morph-card-modal",
  title: "Morph card modal",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "Travel guide cards that grow into a modal, carrying their artwork and title with them, then shrink back into their slot. Escape closes and focus returns.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
    { name: "corner", label: "Corner", type: "range", min: 4, max: 28, default: 18, unit: "px" },
    { name: "blur", label: "Blur backdrop", type: "boolean", default: true },
  ],
};

export default function Demo({ bounce, corner, blur }: { bounce: number; corner: number; blur: boolean }) {
  return <MorphCardModal bounce={bounce} corner={corner} blur={blur} className="w-80" />;
}
