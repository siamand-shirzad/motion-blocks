import type { BlockMeta } from "@/gallery/types";
import { StepperTimeline } from "@/blocks/stepper-timeline";

export const meta: BlockMeta = {
  slug: "stepper-timeline",
  title: "Timeline stepper",
  category: "Steppers & morphing",
  interaction: "Scroll",
  description: "A delivery timeline in its own scroll box. As you scroll, the rail fills to a reading line and each step lights up when the fill reaches it.",
  controls: [
    { name: "anchor", label: "Reading line", type: "range", min: 15, max: 85, default: 45, unit: "%" },
    { name: "height", label: "Height", type: "range", min: 160, max: 360, step: 10, default: 220, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ anchor, height, bounce }: { anchor: number; height: number; bounce: number }) {
  return <StepperTimeline anchor={anchor} height={height} bounce={bounce} />;
}
