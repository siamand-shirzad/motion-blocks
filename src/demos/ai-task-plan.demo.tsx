import type { BlockMeta } from "@/gallery/types";
import { AiTaskPlan } from "@/blocks/ai-task-plan";

export const meta: BlockMeta = {
  slug: "ai-task-plan",
  title: "AI task plan",
  category: "ai-interfaces",
  interaction: "Press",
  description: "A plan the agent proposes before acting. Approve to run the steps one by one with check ticks and a progress bar, or edit the steps, or reject.",
  controls: [
    { name: "stepMs", label: "Step time", type: "range", min: 300, max: 2500, step: 100, default: 1100, unit: "ms" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ stepMs, sound }: { stepMs: number; sound: boolean }) {
  return <AiTaskPlan stepMs={stepMs} sound={sound} />;
}
