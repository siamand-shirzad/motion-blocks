import type { BlockMeta } from "@/gallery/types";
import { AiApprovalCard } from "@/blocks/ai-approval-card";

export const meta: BlockMeta = {
  slug: "ai-approval-card",
  title: "AI approval card",
  category: "AI interfaces",
  interaction: "Press",
  description: "A human-in-the-loop question card: one question at a time with a 1/3 counter, selectable options and Skip or Continue, ending in a summary.",
  controls: [
    { name: "corner", label: "Corner", type: "range", min: 8, max: 32, default: 24, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ corner, sound }: { corner: number; sound: boolean }) {
  return <AiApprovalCard corner={corner} sound={sound} />;
}
