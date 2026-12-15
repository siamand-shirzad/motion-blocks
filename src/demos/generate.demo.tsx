import type { BlockMeta } from "@/gallery/types";
import { Generate } from "@/blocks/generate";

export const meta: BlockMeta = {
  slug: "generate",
  title: "Generate",
  category: "Feedback & status",
  interaction: "Press",
  description: "An AI action button: colour races around its edge while the label steps through what it is doing, then it settles on a check with a burst of sparkles.",
  controls: [
    { name: "duration", label: "Work time", type: "range", min: 1, max: 8, step: 0.2, default: 3.6, unit: "s" },
    { name: "sparkles", label: "Sparkles", type: "range", min: 0, max: 20, default: 10 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ duration, sparkles, bounce }: { duration: number; sparkles: number; bounce: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs text-muted-foreground">#launch-planning · 42 new messages</p>
      <Generate duration={duration} sparkles={sparkles} bounce={bounce} />
    </div>
  );
}
