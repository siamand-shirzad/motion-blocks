import type { BlockMeta } from "@/gallery/types";
import { AiFilterTable } from "@/blocks/ai-filter-table";

export const meta: BlockMeta = {
  slug: "ai-filter-table",
  title: "AI filter table",
  category: "AI interfaces",
  interaction: "Press",
  description: "Status chips with live counts filter a list of agent runs. Rows leave and the rest glide into place on a spring.",
  controls: [
    { name: "stiffness", label: "Stiffness", type: "range", min: 150, max: 700, default: 420 },
    { name: "damping", label: "Damping", type: "range", min: 16, max: 50, default: 34 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ stiffness, damping, corner, sound }: { stiffness: number; damping: number; corner: number; sound: boolean }) {
  return <AiFilterTable stiffness={stiffness} damping={damping} corner={corner} sound={sound} />;
}
