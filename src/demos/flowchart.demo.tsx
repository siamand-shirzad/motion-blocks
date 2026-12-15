import type { BlockMeta } from "@/gallery/types";
import { Flowchart } from "@/blocks/flowchart";
import type { Route } from "@/blocks/whiteboard";

export const meta: BlockMeta = {
  slug: "flowchart",
  title: "Flowchart",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A flowchart editor with start/end, process, decision, I/O, document and database steps. Drag a step's + handle to add the next one already connected, and let auto-layout arrange the chart top-down.",
  controls: [
    { name: "route", label: "Arrows", type: "select", options: ["elbow", "curved", "straight"], default: "elbow" },
    { name: "spacing", label: "Layout spacing", type: "range", min: 32, max: 120, step: 4, default: 60, unit: "px" },
    { name: "sketchy", label: "Hand-drawn", type: "boolean", default: false },
    { name: "minimap", label: "Minimap", type: "boolean", default: true },
  ],
};

export default function Demo({ route, spacing, sketchy, minimap }: { route: string; spacing: number; sketchy: boolean; minimap: boolean }) {
  return (
    <div className="size-full min-h-0 overflow-hidden rounded-xl border bg-background">
      <Flowchart route={route as Route} spacing={spacing} sketchy={sketchy} showMinimap={minimap} />
    </div>
  );
}
