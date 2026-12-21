import type { BlockMeta } from "@/gallery/types";
import { MorphMenuCard } from "@/blocks/morph-menu-card";

export const meta: BlockMeta = {
  slug: "morph-menu-card",
  title: "Morph menu card",
  category: "steppers-morphing",
  section: "Morph",
  interaction: "Press",
  tags: ["menu", "profile", "morph", "status", "shared-element"],
  description: "A profile chip that morphs its own surface into an action menu with shared-element avatar transition and inline status switching.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 26 },
    { name: "corner", label: "Corner", type: "range", min: 10, max: 28, default: 20, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <MorphMenuCard bounce={bounce} corner={corner} />;
}
