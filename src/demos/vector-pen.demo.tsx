import type { BlockMeta } from "@/gallery/types";
import { VectorPen, anchor, type PenPath } from "@/blocks/vector-pen";

export const meta: BlockMeta = {
  slug: "vector-pen",
  title: "Vector pen",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A bezier pen tool: click for corners, drag for smooth handles, close shapes, then move, convert, add and delete points. Grid snapping, fill and stroke styling, a live path readout to copy and SVG export.",
  controls: [
    { name: "grid", label: "Grid size", type: "range", min: 8, max: 48, step: 4, default: 20, unit: "px" },
    { name: "snap", label: "Snap to grid", type: "boolean", default: true },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

const at = (dx: number, dy: number) => (a: ReturnType<typeof anchor>) => ({ ...a, x: a.x + dx, y: a.y + dy });

function sample(): PenPath[] {
  const move = at(400, 280);
  const heart: PenPath = {
    id: "heart",
    closed: true,
    fill: "chart-4",
    stroke: "foreground",
    width: 4,
    pts: [
      { ...anchor(0, 110, -45, -40), ix: 45, iy: -40, smooth: false },
      anchor(-110, -10, 0, -50, 0, 50),
      anchor(-55, -85, 30, 0, -30, 0),
      { ...anchor(0, -45, 22, -28), ix: -22, iy: -28, smooth: false },
      anchor(55, -85, 30, 0, -30, 0),
      anchor(110, -10, 0, 50, 0, -50),
    ].map(move),
  };
  const wave: PenPath = {
    id: "wave",
    closed: false,
    fill: "none",
    stroke: "chart-1",
    width: 5,
    pts: [0, 1, 2, 3, 4].map((i) => anchor(120 + i * 140, 500 + (i % 2 ? -34 : 34), 50, 0, -50, 0)),
  };
  const star: PenPath = {
    id: "star",
    closed: true,
    fill: "chart-3",
    stroke: "foreground",
    width: 3,
    pts: Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 24 : 58;
      return anchor(Math.round(700 + Math.cos(a) * r), Math.round(170 + Math.sin(a) * r));
    }),
  };
  return [wave, heart, star];
}

export default function Demo({ grid, snap, sound }: { grid: number; snap: boolean; sound: boolean }) {
  return <VectorPen defaultPaths={sample()} grid={grid} defaultSnap={snap} sound={sound} />;
}
