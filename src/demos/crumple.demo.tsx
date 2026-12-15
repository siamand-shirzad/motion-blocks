import type { BlockMeta } from "@/gallery/types";
import { Crumple } from "@/blocks/crumple";

export const meta: BlockMeta = {
  slug: "crumple",
  title: "Crumple",
  category: "Lists & gestures",
  interaction: "Drag",
  description: "Sticky notes that crumple into a paper ball as you drag them toward the wastebasket. Drop to discard, let go early to smooth the note flat, and undo to bring it back.",
  controls: [
    { name: "wrinkles", label: "Wrinkles", type: "range", min: 12, max: 64, step: 4, default: 32 },
    { name: "squash", label: "Squash", type: "range", min: 0, max: 100, default: 50 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ wrinkles, squash, bounce }: { wrinkles: number; squash: number; bounce: number }) {
  return <Crumple wrinkles={wrinkles} squash={squash} bounce={bounce} />;
}
