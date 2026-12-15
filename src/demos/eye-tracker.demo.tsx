import type { BlockMeta } from "@/gallery/types";
import { EyeTracker } from "@/blocks/eye-tracker";

export const meta: BlockMeta = {
  slug: "eye-tracker",
  title: "Eye tracker",
  category: "Text & effects",
  interaction: "Hover",
  description: "A mascot whose eyes follow the pointer anywhere on the page, cross when it comes between them, widen up close and blink now and then.",
  controls: [
    { name: "size", label: "Eye size", type: "range", min: 36, max: 96, default: 64, unit: "px" },
    { name: "blinkEvery", label: "Blink every", type: "range", min: 1.5, max: 10, step: 0.5, default: 4, unit: "s" },
    { name: "follow", label: "Follow", type: "range", min: 0, max: 100, default: 55 },
  ],
};

export default function Demo({ size, blinkEvery, follow }: { size: number; blinkEvery: number; follow: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <EyeTracker size={size} blinkEvery={blinkEvery} follow={follow} />
      <p className="text-xs text-muted-foreground">Move the pointer anywhere</p>
    </div>
  );
}
