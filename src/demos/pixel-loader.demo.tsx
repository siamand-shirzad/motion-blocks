import type { BlockMeta } from "@/gallery/types";
import { PixelLoader } from "@/blocks/pixel-loader";

export const meta: BlockMeta = {
  slug: "pixel-loader",
  title: "Pixel loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "A tiny grid of pixels lighting up in a spiral, sweep, snake, ripple or scatter. A crisp, techy loader for builds and data jobs.",
  controls: [
    { name: "pattern", label: "Pattern", type: "select", options: ["spiral", "diagonal", "snake", "ripple", "scatter"], default: "spiral" },
    { name: "grid", label: "Grid", type: "range", min: 3, max: 8, default: 5 },
    { name: "duration", label: "Pass", type: "range", min: 0.6, max: 4, step: 0.1, default: 1.8, unit: "s" },
    { name: "roundness", label: "Roundness", type: "range", min: 0, max: 50, default: 25, unit: "%" },
  ],
};

export default function Demo({ pattern, grid, duration, roundness }: { pattern: "spiral" | "diagonal" | "snake" | "ripple" | "scatter"; grid: number; duration: number; roundness: number }) {
  return (
    <div className="flex items-center gap-5 rounded-2xl border bg-card p-5 shadow-card">
      <PixelLoader pattern={pattern} grid={grid} duration={duration} roundness={roundness} label="Building preview" />
      <div>
        <p className="text-sm font-medium">Building preview</p>
        <p dir="ltr" className="text-start font-mono text-xs text-muted-foreground">feat/checkout-redesign</p>
      </div>
    </div>
  );
}
