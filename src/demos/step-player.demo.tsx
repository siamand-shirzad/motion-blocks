import type { BlockMeta } from "@/gallery/types";
import { StepPlayer } from "@/blocks/step-player";

export const meta: BlockMeta = {
  slug: "step-player",
  title: "Step player",
  category: "Media & players",
  interaction: "Press",
  description: "A how-to that plays itself step by step like stories: a segmented bar fills as each step slides in. Pause, skip or press a segment to jump.",
  controls: [
    { name: "stepDuration", label: "Step length", type: "range", min: 2, max: 10, default: 4, unit: "s" },
    { name: "showNumbers", label: "Numbers", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ stepDuration, showNumbers, bounce }: { stepDuration: number; showNumbers: boolean; bounce: number }) {
  return <StepPlayer title="Pour-over coffee" stepDuration={stepDuration} showNumbers={showNumbers} bounce={bounce} />;
}
