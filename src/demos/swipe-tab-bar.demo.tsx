import type { BlockMeta } from "@/gallery/types";
import { SwipeTabBar } from "@/blocks/swipe-tab-bar";

export const meta: BlockMeta = {
  slug: "swipe-tab-bar",
  title: "Swipe tab bar",
  category: "Navigation & layout",
  interaction: "Swipe",
  description: "Drag the tab bar and the page slides with your hand. A flick keeps going. Style switches the same gesture between an underline, a sliding pill, and an icon dock.",
  controls: [
    { name: "look", label: "Style", type: "select", options: ["underline", "pill", "icons"], default: "underline" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 32 },
  ],
};

export default function Demo({ look, bounce }: { look: "underline" | "pill" | "icons"; bounce: number }) {
  return <SwipeTabBar key={look} look={look} bounce={bounce} />;
}
