import type { BlockMeta } from "@/gallery/types";
import { LongPressRadial } from "@/blocks/long-press-radial";

export const meta: BlockMeta = {
  slug: "long-press-radial",
  title: "Long-press radial menu",
  category: "lists-gestures",
  section: "Swipe & drag",
  interaction: "Drag",
  tags: ["radial", "long-press", "menu", "gesture", "bloom"],
  description: "Hold the center button and drag toward any action to select it with magnetic snap, or tap and use keyboard arrow keys.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 56, max: 92, default: 74, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 36 },
  ],
};

export default function Demo({ radius, bounce }: { radius: number; bounce: number }) {
  return <LongPressRadial radius={radius} bounce={bounce} />;
}
