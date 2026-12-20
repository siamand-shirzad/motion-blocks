import type { BlockMeta } from "@/gallery/types";
import { AiInsightCards } from "@/blocks/ai-insight-cards";

export const meta: BlockMeta = {
  slug: "ai-insight-cards",
  title: "AI insight cards",
  category: "ai-interfaces",
  interaction: "Press",
  description: "Paged agent insights with mini charts that draw themselves in. Swipe the card, use the arrow keys or tap the dots; auto-advance is optional.",
  controls: [
    { name: "autoAdvance", label: "Auto-advance", type: "range", min: 0, max: 8000, step: 500, default: 0, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 32, default: 20, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ autoAdvance, corner, sound }: { autoAdvance: number; corner: number; sound: boolean }) {
  return <AiInsightCards autoAdvance={autoAdvance} corner={corner} sound={sound} />;
}
