import type { BlockMeta } from "@/gallery/types";
import { Listen } from "@/blocks/listen";

export const meta: BlockMeta = {
  slug: "listen",
  title: "Listen",
  category: "Media & players",
  interaction: "Press",
  description: "A “Listen to this article” pill that unfolds into a compact player while the text lights up as it is read. Press any word to jump there.",
  controls: [
    { name: "wpm", label: "Words / min", type: "range", min: 100, max: 320, default: 180 },
    { name: "highlight", label: "Highlight", type: "select", options: ["word", "sentence"], default: "word" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ wpm, highlight, bounce }: { wpm: number; highlight: "word" | "sentence"; bounce: number }) {
  return <Listen wpm={wpm} highlight={highlight} bounce={bounce} />;
}
