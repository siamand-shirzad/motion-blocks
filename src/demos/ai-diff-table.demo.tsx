import type { BlockMeta } from "@/gallery/types";
import { AiDiffTable } from "@/blocks/ai-diff-table";

export const meta: BlockMeta = {
  slug: "ai-diff-table",
  title: "AI diff table",
  category: "AI interfaces",
  interaction: "Press",
  layout: "wide",
  description: "AI-proposed edits sweep through a table: changed cells show old to new with highlights. Accept or reject per row, or Accept all.",
  controls: [
    { name: "sweepMs", label: "Sweep speed", type: "range", min: 150, max: 900, step: 10, default: 420, unit: "ms/row" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ sweepMs, sound }: { sweepMs: number; sound: boolean }) {
  return <AiDiffTable sweepMs={sweepMs} sound={sound} />;
}
