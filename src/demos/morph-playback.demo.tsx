import type { BlockMeta } from "@/gallery/types";
import { MorphPlayback } from "@/blocks/morph-playback";

export const meta: BlockMeta = {
  slug: "morph-playback",
  title: "Morph playback",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A round play button that grows into a now-playing bar. Pause keeps the progress; closing folds the bar back into the button.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 26 },
    { name: "duration", label: "Length", type: "range", min: 6, max: 40, step: 1, default: 18, unit: "s" },
  ],
};

export default function Demo({ bounce, duration }: { bounce: number; duration: number }) {
  return <MorphPlayback bounce={bounce} duration={duration} />;
}
