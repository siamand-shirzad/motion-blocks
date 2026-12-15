import type { BlockMeta } from "@/gallery/types";
import { SwipeDeck } from "@/blocks/swipe-deck";

export const meta: BlockMeta = {
  slug: "swipe-deck",
  title: "Swipe deck",
  category: "Lists & gestures",
  interaction: "Swipe",
  description: "A stack of cards you sort by flicking the top one to keep or pass. Buttons and the arrow keys do the same; the card tilts and stamps its verdict as it goes.",
  controls: [
    { name: "threshold", label: "Threshold", type: "range", min: 40, max: 200, default: 110, unit: "px" },
    { name: "tilt", label: "Tilt", type: "range", min: 0, max: 30, default: 14, unit: "°" },
    { name: "depth", label: "Stack depth", type: "range", min: 0, max: 3, default: 2 },
  ],
};

export default function Demo({ threshold, tilt, depth }: { threshold: number; tilt: number; depth: number }) {
  return <SwipeDeck threshold={threshold} tilt={tilt} depth={depth} label="Shortlist candidates" />;
}
