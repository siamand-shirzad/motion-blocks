import type { BlockMeta } from "@/gallery/types";
import { AiRecommendationCard } from "@/blocks/ai-recommendation-card";

export const meta: BlockMeta = {
  slug: "ai-recommendation-card",
  title: "AI recommendation card",
  category: "ai-interfaces",
  interaction: "Press",
  description: "An agent suggestion with an animated confidence meter, expandable reasons, and Accept, Dismiss or Why? actions.",
  controls: [
    { name: "confidence", label: "Confidence", type: "range", min: 10, max: 99, default: 86, unit: "%" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ confidence, sound }: { confidence: number; sound: boolean }) {
  return <AiRecommendationCard confidence={confidence} sound={sound} />;
}
