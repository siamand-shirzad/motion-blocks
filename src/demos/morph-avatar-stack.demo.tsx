import type { BlockMeta } from "@/gallery/types";
import { MorphAvatarStack } from "@/blocks/morph-avatar-stack";

export const meta: BlockMeta = {
  slug: "morph-avatar-stack",
  title: "Morph avatar stack",
  category: "steppers-morphing",
  section: "Morph",
  interaction: "Press",
  tags: ["avatars", "participants", "stack", "morph", "roster"],
  description: "A compact row of overlapping avatars that expands into a full participant card with invite and remove actions.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 26 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <MorphAvatarStack bounce={bounce} corner={corner} />;
}
