import type { BlockMeta } from "@/gallery/types";
import { Sound } from "@/blocks/sound";

export const meta: BlockMeta = {
  slug: "sound",
  title: "Sound",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A mute switch whose speaker draws its sound waves out one by one when turned on and strikes them through when muted.",
  controls: [
    { name: "waves", label: "Waves", type: "range", min: 1, max: 3, default: 3 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 200, default: 70, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "showLabel", label: "Label", type: "boolean", default: true },
  ],
};

export default function Demo({ waves, stagger, bounce, showLabel }: { waves: number; stagger: number; bounce: number; showLabel: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs text-muted-foreground">Notification sounds</p>
      <Sound waves={waves} stagger={stagger} bounce={bounce} showLabel={showLabel} />
    </div>
  );
}
