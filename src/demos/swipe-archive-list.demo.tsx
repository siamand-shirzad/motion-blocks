import type { BlockMeta } from "@/gallery/types";
import { SwipeArchiveList } from "@/blocks/swipe-archive-list";

export const meta: BlockMeta = {
  slug: "swipe-archive-list",
  title: "Swipe archive list",
  category: "lists-gestures",
  section: "Swipe & drag",
  interaction: "Swipe",
  tags: ["swipe", "inbox", "archive", "pin", "undo", "gesture"],
  description: "An inbox list where swiping toward the end archives with Undo and swiping toward the start pins the row, with full RTL mirroring.",
  controls: [
    { name: "threshold", label: "Threshold", type: "range", min: 48, max: 120, default: 84, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ threshold, bounce, corner }: { threshold: number; bounce: number; corner: number }) {
  return <SwipeArchiveList threshold={threshold} bounce={bounce} corner={corner} />;
}
