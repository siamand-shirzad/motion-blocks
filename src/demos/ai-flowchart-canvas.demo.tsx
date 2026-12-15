import type { BlockMeta } from "@/gallery/types";
import { AiFlowchartCanvas } from "@/blocks/ai-flowchart-canvas";

export const meta: BlockMeta = {
  slug: "ai-flowchart-canvas",
  title: "AI flowchart canvas",
  category: "AI interfaces",
  interaction: "Drag",
  layout: "wide",
  description: "Trigger, condition and action steps on a dotted canvas. Drag a step and its curved edges follow, drag the background to pan, add steps with the button.",
  controls: [
    { name: "edgeWidth", label: "Edge width", type: "range", min: 1, max: 4, step: 0.25, default: 1.75, unit: "px" },
    { name: "grid", label: "Dot spacing", type: "range", min: 12, max: 36, default: 20, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ edgeWidth, grid, corner, sound }: { edgeWidth: number; grid: number; corner: number; sound: boolean }) {
  return <AiFlowchartCanvas edgeWidth={edgeWidth} grid={grid} corner={corner} sound={sound} />;
}
