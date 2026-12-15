import type { BlockMeta } from "@/gallery/types";
import { MorphText } from "@/blocks/morph-text";

export const meta: BlockMeta = {
  slug: "morph-text",
  title: "Morph text",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A word that becomes the next one letter by letter: shared letters glide into place, the rest sink out and rise in. Press it or let it cycle.",
  controls: [
    { name: "interval", label: "Interval", type: "range", min: 0, max: 5, step: 0.2, default: 2.4, unit: "s" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 80, default: 28, unit: "ms" },
  ],
};

export default function Demo({ interval, bounce, stagger }: { interval: number; bounce: number; stagger: number }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p className="text-sm text-muted-foreground">One workspace to</p>
      <MorphText interval={interval} bounce={bounce} stagger={stagger} className="text-4xl font-semibold tracking-tight" />
      <p className="text-sm text-muted-foreground">everything you ship.</p>
    </div>
  );
}
