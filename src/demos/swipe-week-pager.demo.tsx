import type { BlockMeta } from "@/gallery/types";
import { SwipeWeekPager } from "@/blocks/swipe-week-pager";

export const meta: BlockMeta = {
  slug: "swipe-week-pager",
  title: "Swipe week pager",
  category: "lists-gestures",
  section: "Swipe & drag",
  interaction: "Swipe",
  tags: ["calendar", "week", "swipe", "agenda", "pager"],
  description: "A compact week agenda with a draggable day strip, arrow buttons, Today shortcut and RTL-aware paging.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 26 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <SwipeWeekPager bounce={bounce} corner={corner} />;
}
