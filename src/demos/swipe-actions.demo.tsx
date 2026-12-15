import type { BlockMeta } from "@/gallery/types";
import { SwipeActions } from "@/blocks/swipe-actions";

export const meta: BlockMeta = {
  slug: "swipe-actions",
  title: "Swipe actions",
  category: "iOS & Liquid Glass",
  interaction: "Swipe",
  description: "iOS Mail rows: swipe to reveal actions that grow with your finger, flick to open, or keep pulling until Trash fills the row and let go to delete. Rubber-bands past the edge.",
  controls: [
    { name: "actionWidth", label: "Action width", type: "range", min: 56, max: 90, default: 68, unit: "px" },
    { name: "fullSwipe", label: "Full swipe deletes", type: "boolean", default: true },
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 700, default: 420 },
    { name: "rubber", label: "Rubber band", type: "range", min: 0.2, max: 1, step: 0.05, default: 0.55 },
  ],
};

export default function Demo({ actionWidth, fullSwipe, stiffness, rubber }: { actionWidth: number; fullSwipe: boolean; stiffness: number; rubber: number }) {
  return <SwipeActions actionWidth={actionWidth} fullSwipe={fullSwipe} stiffness={stiffness} rubber={rubber} />;
}
