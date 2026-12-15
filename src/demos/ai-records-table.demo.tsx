import type { BlockMeta } from "@/gallery/types";
import { AiRecordsTable } from "@/blocks/ai-records-table";

export const meta: BlockMeta = {
  slug: "ai-records-table",
  title: "AI records table",
  category: "AI interfaces",
  interaction: "Press",
  layout: "wide",
  description: "A CRM-style grid with tags, relationship-strength dots, sortable columns, tri-state row selection and a sticky header. Click a column to sort.",
  controls: [
    { name: "height", label: "Body height", type: "range", min: 160, max: 400, default: 260, unit: "px" },
    { name: "stiffness", label: "Row spring", type: "range", min: 150, max: 700, default: 420 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ height, stiffness, corner, sound }: { height: number; stiffness: number; corner: number; sound: boolean }) {
  return <AiRecordsTable height={height} stiffness={stiffness} corner={corner} sound={sound} />;
}
