import type { BlockMeta } from "@/gallery/types";
import { GripNote } from "@/blocks/grip-note";

export const meta: BlockMeta = {
  slug: "grip-note",
  title: "Grip note",
  category: "Cards & surfaces",
  interaction: "Drag",
  description: "Sticky notes you move by their grip. Each one hangs from the pointer and swings with your speed, then sways to rest; grips also nudge notes with the arrow keys.",
  controls: [
    { name: "swing", label: "Swing", type: "range", min: 0, max: 100, default: 50 },
    { name: "grid", label: "Grid snap", type: "range", min: 0, max: 32, step: 4, default: 0, unit: "px" },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 10, default: 4, unit: "%" },
  ],
};

export default function Demo({ swing, grid, lift }: { swing: number; grid: number; lift: number }) {
  return <GripNote swing={swing} grid={grid} lift={lift} />;
}
