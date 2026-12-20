import type { BlockMeta } from "@/gallery/types";
import { AiContextCards } from "@/blocks/ai-context-cards";

export const meta: BlockMeta = {
  slug: "ai-context-cards",
  title: "AI context cards",
  category: "ai-interfaces",
  interaction: "Hover",
  description: "Retrieved knowledge chunks as cards with source initials and relevance bars. Hover to lift one, click to expand the full passage.",
  controls: [
    { name: "lift", label: "Lift", type: "range", min: 0, max: 10, default: 4, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ lift, sound }: { lift: number; sound: boolean }) {
  return <AiContextCards lift={lift} sound={sound} />;
}
