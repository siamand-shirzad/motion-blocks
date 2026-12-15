import type { BlockMeta } from "@/gallery/types";
import { AiTaskRows } from "@/blocks/ai-task-rows";

export const meta: BlockMeta = {
  slug: "ai-task-rows",
  title: "AI task rows",
  category: "AI interfaces",
  interaction: "Press",
  description: "A live agent task list with running, failed, queued and completed rows. Retry a failed row and it updates itself, then the queue moves on.",
  controls: [
    { name: "speed", label: "Speed", type: "range", min: 4, max: 40, default: 16 },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ speed, sound }: { speed: number; sound: boolean }) {
  return <AiTaskRows speed={speed} sound={sound} />;
}
