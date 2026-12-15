import type { BlockMeta } from "@/gallery/types";
import { FallingText } from "@/blocks/falling-text";

export const meta: BlockMeta = {
  slug: "falling-text",
  title: "Falling text",
  category: "Text & effects",
  interaction: "Hover",
  description: "Brush across a sentence and its letters tumble to the floor, bounce, and climb back into place. A playful touch for empty states and 404 pages.",
  controls: [
    { name: "fall", label: "Fall time", type: "range", min: 0.25, max: 1.2, step: 0.05, default: 0.55, unit: "s" },
    { name: "returnAfter", label: "Return after", type: "range", min: 400, max: 4000, step: 100, default: 1600, unit: "ms" },
    { name: "spin", label: "Spin", type: "range", min: 0, max: 180, default: 70, unit: "°" },
  ],
};

export default function Demo({ fall, returnAfter, spin }: { fall: number; returnAfter: number; spin: number }) {
  return <FallingText className="w-[20rem] max-w-full" fall={fall} returnAfter={returnAfter} spin={spin} />;
}
