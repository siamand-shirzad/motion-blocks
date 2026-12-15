import type { BlockMeta } from "@/gallery/types";
import { LoadCards } from "@/blocks/load-cards";

export const meta: BlockMeta = {
  slug: "load-cards",
  title: "Load cards",
  category: "Feedback & status",
  interaction: "Press",
  description: "A reading list with a Load more button that spins, drops in shimmering placeholders and then lets the new cards rise in one by one.",
  controls: [
    { name: "batch", label: "Batch size", type: "range", min: 1, max: 4, default: 2 },
    { name: "delay", label: "Load time", type: "range", min: 200, max: 2500, step: 100, default: 900, unit: "ms" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 200, default: 70, unit: "ms" },
  ],
};

export default function Demo({ batch, delay, stagger }: { batch: number; delay: number; stagger: number }) {
  return <LoadCards batch={batch} delay={delay} stagger={stagger} />;
}
