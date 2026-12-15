import type { BlockMeta } from "@/gallery/types";
import { AiStreamingText } from "@/blocks/ai-streaming-text";

export const meta: BlockMeta = {
  slug: "ai-streaming-text",
  title: "AI streaming text",
  category: "AI interfaces",
  interaction: "Press",
  description: "An answer that streams in word by word with inline source chips, then reveals copy, retry and rating actions plus follow-up suggestions. Retry replays it.",
  controls: [
    { name: "speed", label: "Speed", type: "range", min: 4, max: 40, default: 14, unit: " w/s" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ speed, sound }: { speed: number; sound: boolean }) {
  return <AiStreamingText speed={speed} sound={sound} />;
}
