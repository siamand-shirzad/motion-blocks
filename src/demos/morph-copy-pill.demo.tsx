import type { BlockMeta } from "@/gallery/types";
import { MorphCopyPill } from "@/blocks/morph-copy-pill";

export const meta: BlockMeta = {
  slug: "morph-copy-pill",
  title: "Morph copy pill",
  category: "steppers-morphing",
  section: "Morph",
  interaction: "Press",
  tags: ["copy", "share", "pill", "morph", "confirmation"],
  description: "A split copy pill that morphs between idle, copied confirmation, and an inline strip of share formats inside one surface.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 22, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <MorphCopyPill bounce={bounce} corner={corner} />;
}
