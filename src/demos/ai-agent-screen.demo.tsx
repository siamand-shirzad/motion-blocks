import type { BlockMeta } from "@/gallery/types";
import { AiAgentScreen } from "@/blocks/ai-agent-screen";

export const meta: BlockMeta = {
  slug: "ai-agent-screen",
  title: "AI agent screen",
  category: "ai-interfaces",
  interaction: "Press",
  description: "Watch an agent drive a mock browser: the cursor clicks through an invoice flow. Switch between Open, Teach and Record, and scrub the timeline.",
  controls: [
    { name: "speed", label: "Speed", type: "range", min: 0.5, max: 3, step: 0.25, default: 1, unit: "×" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ speed, corner, sound }: { speed: number; corner: number; sound: boolean }) {
  return <AiAgentScreen speed={speed} corner={corner} sound={sound} />;
}
