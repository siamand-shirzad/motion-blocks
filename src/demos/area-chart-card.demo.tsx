import type { BlockMeta } from "@/gallery/types";
import { AreaChartCard } from "@/blocks/area-chart-card";

export const meta: BlockMeta = {
  slug: "area-chart-card",
  title: "Area chart card",
  category: "App components",
  interaction: "Hover",
  layout: "wide",
  description: "A dashboard chart card with a range switch, a rolling total and a two-series area chart. Hover or use the arrow keys to read each day; the legend toggles series.",
  controls: [
    { name: "curve", label: "Curve", type: "select", options: ["smooth", "linear"], default: "smooth" },
    { name: "fill", label: "Fill", type: "range", min: 0, max: 60, default: 28, unit: "%" },
    { name: "grid", label: "Grid", type: "boolean", default: true },
    { name: "height", label: "Height", type: "range", min: 120, max: 260, default: 170, unit: "px" },
  ],
};

export default function Demo({ curve, fill, grid, height }: { curve: "smooth" | "linear"; fill: number; grid: boolean; height: number }) {
  return <AreaChartCard curve={curve} fill={fill} grid={grid} height={height} className="max-w-3xl" />;
}
