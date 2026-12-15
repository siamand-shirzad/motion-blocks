import type { BlockMeta } from "@/gallery/types";
import { BlocksLoader } from "@/blocks/blocks-loader";

export const meta: BlockMeta = {
  slug: "blocks-loader",
  title: "Blocks loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "An endless sliding-tile puzzle: blocks spring into the gap one after another and march round the grid. Fun for builds, imports and set-up steps.",
  controls: [
    { name: "grid", label: "Grid", type: "select", options: ["2", "3"], default: "2" },
    { name: "size", label: "Block", type: "range", min: 8, max: 32, default: 18, unit: "px" },
    { name: "interval", label: "Beat", type: "range", min: 150, max: 1000, step: 10, default: 420, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ grid, size, interval, bounce }: { grid: "2" | "3"; size: number; interval: number; bounce: number }) {
  return (
    <div className="flex flex-col items-center gap-5">
      <BlocksLoader grid={grid === "3" ? 3 : 2} size={size} interval={interval} bounce={bounce} label="Importing 1,240 contacts" />
      <div className="text-center">
        <p className="text-sm font-medium">Importing contacts</p>
        <p className="text-xs text-muted-foreground">1,240 rows from contacts.csv</p>
      </div>
    </div>
  );
}
