import type { BlockMeta } from "@/gallery/types";
import { AiAgentAsk, type AgentTool } from "@/blocks/ai-agent-ask";

export const meta: BlockMeta = {
  slug: "ai-agent-ask",
  title: "AI agent ask",
  category: "AI interfaces",
  interaction: "Press",
  description: "An agent asks to connect one tool before it continues. Connect shows a spinner and then a connected state; Not now folds the card away with Undo.",
  controls: [
    { name: "tool", label: "Tool", type: "select", options: ["Stripe", "Linear", "Figma"], default: "Stripe" },
    { name: "connectMs", label: "Connect time", type: "range", min: 400, max: 4000, step: 100, default: 1600, unit: "ms" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ tool, connectMs, sound }: { tool: string; connectMs: number; sound: boolean }) {
  return <AiAgentAsk tool={tool as AgentTool} connectMs={connectMs} sound={sound} />;
}
