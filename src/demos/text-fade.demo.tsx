import type { BlockMeta } from "@/gallery/types";
import { TextFade, type TextFadeOrder } from "@/blocks/text-fade";

export const meta: BlockMeta = {
  slug: "text-fade",
  title: "Text fade",
  category: "Text & effects",
  interaction: "Press",
  description: "A card of rotating lines; press it and the text fades out and in letter by letter, from the start, centre, end or scattered.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 80, default: 28, unit: "ms" },
    { name: "duration", label: "Duration", type: "range", min: 120, max: 1200, step: 20, default: 420, unit: "ms" },
    { name: "order", label: "Order", type: "select", options: ["start", "center", "end", "random"], default: "start" },
    { name: "byWord", label: "By word", type: "boolean", default: false },
  ],
};

export default function Demo({ stagger, duration, order, byWord }: { stagger: number; duration: number; order: string; byWord: boolean }) {
  return <TextFade className="w-[20rem] max-w-full" stagger={stagger} duration={duration} order={order as TextFadeOrder} byWord={byWord} />;
}
