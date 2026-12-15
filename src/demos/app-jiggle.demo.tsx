import type { BlockMeta } from "@/gallery/types";
import { AppJiggle } from "@/blocks/app-jiggle";

export const meta: BlockMeta = {
  slug: "app-jiggle",
  title: "App jiggle",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "An iOS home screen. Hold an icon to enter wiggle mode, then drag icons to rearrange them while the rest spring out of the way; tap the badge to remove one.",
  controls: [
    { name: "wiggle", label: "Wiggle", type: "range", min: 0.5, max: 5, step: 0.1, default: 2.2, unit: "°" },
    { name: "holdMs", label: "Hold time", type: "range", min: 200, max: 1000, step: 50, default: 500, unit: "ms" },
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 700, default: 420 },
  ],
};

export default function Demo({ wiggle, holdMs, stiffness }: { wiggle: number; holdMs: number; stiffness: number }) {
  return <AppJiggle wiggle={wiggle} holdMs={holdMs} stiffness={stiffness} />;
}
