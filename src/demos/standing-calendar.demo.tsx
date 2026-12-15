import type { BlockMeta } from "@/gallery/types";
import { StandingCalendar } from "@/blocks/standing-calendar";

export const meta: BlockMeta = {
  slug: "standing-calendar",
  title: "Standing calendar",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "A tent-style desk calendar: press next and the sheet flips up over the binding rings to reveal tomorrow; press back and yesterday swings down on top.",
  controls: [
    { name: "duration", label: "Flip time", type: "range", min: 250, max: 1400, step: 50, default: 650, unit: "ms" },
    { name: "perspective", label: "Perspective", type: "range", min: 300, max: 1500, step: 50, default: 700, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 12, unit: "px" },
  ],
};

export default function Demo({ duration, perspective, corner }: { duration: number; perspective: number; corner: number }) {
  return <StandingCalendar duration={duration} perspective={perspective} corner={corner} />;
}
