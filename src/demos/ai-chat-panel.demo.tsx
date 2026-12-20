import type { BlockMeta } from "@/gallery/types";
import { AiChatPanel } from "@/blocks/ai-chat-panel";

export const meta: BlockMeta = {
  slug: "ai-chat-panel",
  title: "AI chat panel",
  category: "ai-interfaces",
  interaction: "Type",
  description: "A tabbed assistant panel with message bubbles, expandable reasoning on replies, a typing indicator and a composer. Type a message and press Enter.",
  controls: [
    { name: "replyDelay", label: "Reply delay", type: "range", min: 300, max: 3000, step: 100, default: 1300, unit: "ms" },
    { name: "height", label: "Height", type: "range", min: 300, max: 520, default: 400, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ replyDelay, height, sound }: { replyDelay: number; height: number; sound: boolean }) {
  return <AiChatPanel replyDelay={replyDelay} height={height} sound={sound} />;
}
