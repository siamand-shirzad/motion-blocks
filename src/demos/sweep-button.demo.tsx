import type { BlockMeta } from "@/gallery/types";
import { SweepButton } from "@/blocks/sweep-button";

export const meta: BlockMeta = {
  slug: "sweep-button",
  title: "Sweep button",
  category: "Inputs & controls",
  interaction: "Hover",
  description: "An outlined button whose fill sweeps in from the side your pointer enters and out the side it leaves, inverting the label as it passes.",
  controls: [
    { name: "directional", label: "Follow pointer", type: "boolean", default: true },
    { name: "tone", label: "Tone", type: "select", options: ["primary", "foreground", "destructive"], default: "primary" },
    { name: "duration", label: "Duration", type: "range", min: 120, max: 800, step: 20, default: 320, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 12, unit: "px" },
  ],
};

export default function Demo({ directional, tone, duration, corner }: { directional: boolean; tone: "primary" | "foreground" | "destructive"; duration: number; corner: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <SweepButton directional={directional} tone={tone} duration={duration} corner={corner}>
        Start free trial
      </SweepButton>
      <p className="text-xs text-muted-foreground">Enter from any side</p>
    </div>
  );
}
