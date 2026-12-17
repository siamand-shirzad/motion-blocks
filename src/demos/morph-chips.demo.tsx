import type { BlockMeta } from "@/gallery/types";
import { MorphChips } from "@/blocks/morph-chips";

export const meta: BlockMeta = {
  slug: "morph-chips",
  title: "Morph chips",
  category: "Steppers & morphing",
  interaction: "Type",
  description: "Type a topic and press Enter. The word lifts out of the field and lands in the row as a chip; Backspace takes the last one back.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <p className="text-sm font-semibold">Topics on this block</p>
      <MorphChips bounce={bounce} />
    </div>
  );
}
