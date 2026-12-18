import type { BlockMeta } from "@/gallery/types";
import { MilestoneBadge } from "@/blocks/milestone-badge";

export const meta: BlockMeta = {
  slug: "milestone-badge",
  title: "Milestone badge",
  category: "Feedback & status",
  interaction: "Press",
  description: "An achievement medallion that springs into place with radial sparks and a completion check when unlocked. Cycle across tiers to preview each badge.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 42 },
    { name: "sparks", label: "Sparks", type: "range", min: 6, max: 18, step: 2, default: 10 },
  ],
};

export default function Demo({ bounce, sparks }: { bounce: number; sparks: number }) {
  return <MilestoneBadge bounce={bounce} sparks={sparks} />;
}
