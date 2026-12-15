import type { BlockMeta } from "@/gallery/types";
import { AiAgentAvatar } from "@/blocks/ai-agent-avatar";

export const meta: BlockMeta = {
  slug: "ai-agent-avatar",
  title: "AI agent avatar",
  category: "AI interfaces",
  interaction: "Press",
  description: "A glass marble generated from the agent's name. Idle, Working and Waiting animate differently; Shuffle picks a new name and a new marble.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 72, max: 160, default: 112, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 32, default: 20, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ size, corner, sound }: { size: number; corner: number; sound: boolean }) {
  return <AiAgentAvatar size={size} corner={corner} sound={sound} />;
}
