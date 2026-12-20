import type { BlockMeta } from "@/gallery/types";
import { AiThinkingTrace } from "@/blocks/ai-thinking-trace";

export const meta: BlockMeta = {
  slug: "ai-thinking-trace",
  title: "AI thinking trace",
  category: "ai-interfaces",
  interaction: "Press",
  description: "A collapsible agent trace: reasoning, search and code steps with status icons and duration chips. Open steps for detail, or replay the run.",
  controls: [
    { name: "defaultOpen", label: "Open at start", type: "boolean", default: true },
    { name: "replaySpeed", label: "Replay speed", type: "range", min: 0.4, max: 2, step: 0.1, default: 1 },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ defaultOpen, replaySpeed, sound }: { defaultOpen: boolean; replaySpeed: number; sound: boolean }) {
  return <AiThinkingTrace key={String(defaultOpen)} defaultOpen={defaultOpen} replaySpeed={replaySpeed} sound={sound} />;
}
