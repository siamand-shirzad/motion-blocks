import type { BlockMeta } from "@/gallery/types";
import { TextRise } from "@/blocks/text-rise";

export const meta: BlockMeta = {
  slug: "text-rise",
  title: "Text rise",
  category: "Text & effects",
  interaction: "Press",
  description: "A headline card: each press lifts the line out of its mask and springs the next one up from below, letter by letter.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 90, default: 30, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "byWord", label: "By word", type: "boolean", default: false },
  ],
};

export default function Demo({ stagger, bounce, byWord }: { stagger: number; bounce: number; byWord: boolean }) {
  return <TextRise className="w-[20rem] max-w-full" stagger={stagger} bounce={bounce} byWord={byWord} />;
}
