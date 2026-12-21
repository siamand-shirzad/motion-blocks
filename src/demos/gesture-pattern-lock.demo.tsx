import type { BlockMeta } from "@/gallery/types";
import { GesturePatternLock } from "@/blocks/gesture-pattern-lock";

export const meta: BlockMeta = {
  slug: "gesture-pattern-lock",
  title: "Gesture pattern lock",
  category: "lists-gestures",
  section: "Swipe & drag",
  interaction: "Drag",
  tags: ["pattern", "lock", "gesture", "unlock", "security"],
  description: "Draw a pattern across a 3×3 grid to set it, then draw it again to unlock, with keyboard-accessible dot buttons.",
  controls: [
    { name: "minDots", label: "Minimum dots", type: "range", min: 3, max: 6, default: 4 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 22, unit: "px" },
  ],
};

export default function Demo({ minDots, corner }: { minDots: number; corner: number }) {
  return <GesturePatternLock minDots={minDots} corner={corner} />;
}
