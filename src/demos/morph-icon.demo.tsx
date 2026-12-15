import type { BlockMeta } from "@/gallery/types";
import { MorphIconSet } from "@/blocks/morph-icon";

export const meta: BlockMeta = {
  slug: "morph-icon",
  title: "Morph icon",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "Toggle icons that morph their own SVG geometry: menu to close, play to pause, plus to check, heart to filled, chevron to close. Each one is a pressed-state button.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 16, max: 40, default: 24, unit: "px" },
    { name: "strokeWidth", label: "Stroke", type: "range", min: 1, max: 3, step: 0.25, default: 2 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ size, strokeWidth, bounce }: { size: number; strokeWidth: number; bounce: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <MorphIconSet size={size} strokeWidth={strokeWidth} bounce={bounce} />
      <p className="text-xs text-muted-foreground">Tap any icon to morph it</p>
    </div>
  );
}
