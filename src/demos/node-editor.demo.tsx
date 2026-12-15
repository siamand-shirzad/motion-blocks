import type { BlockMeta } from "@/gallery/types";
import { NodeEditor } from "@/blocks/node-editor";

export const meta: BlockMeta = {
  slug: "node-editor",
  title: "Node editor",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A node-graph editor with typed ports. Drag wires between same-coloured ports (mismatches shake and refuse), tweak sliders and watch the Result node re-evaluate live, then auto-layout the graph.",
  controls: [
    { name: "snap", label: "Grid snap", type: "range", min: 0, max: 32, step: 8, default: 8, unit: "px" },
    { name: "tension", label: "Wire tension", type: "range", min: 0.15, max: 0.9, step: 0.05, default: 0.5 },
    { name: "minimap", label: "Minimap", type: "boolean", default: true },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ snap, tension, minimap, sound }: { snap: number; tension: number; minimap: boolean; sound: boolean }) {
  return <NodeEditor snap={snap} tension={tension} minimap={minimap} sound={sound} />;
}
