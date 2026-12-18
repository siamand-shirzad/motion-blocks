import type { BlockMeta } from "@/gallery/types";
import { SwipeTabBar } from "@/blocks/swipe-tab-bar";

export const meta: BlockMeta = {
  slug: "swipe-tab-bar",
  title: "Swipe tab bar",
  category: "Navigation & layout",
  interaction: "Swipe",
  description: "Drag the tab bar left or right and it follows your hand, then settles on the tab in the middle. Swipe the page and the bar scrolls with it.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 32 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return <SwipeTabBar bounce={bounce} />;
}
