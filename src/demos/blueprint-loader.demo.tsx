import type { BlockMeta } from "@/gallery/types";
import { BlueprintLoader } from "@/blocks/blueprint-loader";

export const meta: BlockMeta = {
  slug: "blueprint-loader",
  title: "Blueprint loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "A technical drawing that inks itself on graph paper, dimensions and all, then starts over. For plans, renders and anything being built.",
  controls: [
    { name: "subject", label: "Drawing", type: "select", options: ["house", "box"], default: "house" },
    { name: "duration", label: "Cycle", type: "range", min: 2, max: 9, step: 0.5, default: 4.5, unit: "s" },
    { name: "grid", label: "Grid", type: "boolean", default: true },
    { name: "stroke", label: "Stroke", type: "range", min: 0.6, max: 2.4, step: 0.1, default: 1.2 },
  ],
};

export default function Demo({ subject, duration, grid, stroke }: { subject: "house" | "box"; duration: number; grid: boolean; stroke: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <BlueprintLoader subject={subject} duration={duration} grid={grid} stroke={stroke} width={200} label="Generating floor plan" />
      <p className="text-sm text-muted-foreground">Generating floor plan…</p>
    </div>
  );
}
