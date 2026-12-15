import type { BlockMeta } from "@/gallery/types";
import { DrawingPad, type PadBackground, type PadStroke } from "@/blocks/drawing-pad";

export const meta: BlockMeta = {
  slug: "drawing-pad",
  title: "Drawing pad",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "A freehand sketch pad with pressure-aware brush, marker, highlighter and eraser. Strokes are smooth SVG paths; pick colour, size and paper, undo, pinch to zoom and export a PNG.",
  controls: [
    { name: "smoothing", label: "Smoothing", type: "range", min: 0, max: 100, default: 60 },
    { name: "background", label: "Paper", type: "select", options: ["grid", "paper", "dots", "sky", "mint", "blush"], default: "grid" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

let n = 0;
/** Builds a stroke from centre-line points; pressure swells in the middle like a real pen stroke. */
function stroke(tool: PadStroke["tool"], color: string, size: number, pts: [number, number][], taper = true): PadStroke {
  return {
    id: `s${n++}`,
    tool,
    color,
    size,
    pts: pts.map(([x, y], i) => [x, y, taper ? 0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / pts.length) ** 0.6 : 0.7]),
  };
}
const along = (count: number, fn: (t: number) => [number, number]) => Array.from({ length: count }, (_, i) => fn(i / (count - 1)));

function sample(): PadStroke[] {
  n = 0;
  const hill = (base: number, amp: number, phase: number) => along(60, (t) => [t * 880 + 10, base - Math.sin(t * Math.PI * 1.3 + phase) * amp]);
  const sun = (cx: number, cy: number, r: number) => along(48, (t) => [cx + Math.cos(t * Math.PI * 2 - 1) * r, cy + Math.sin(t * Math.PI * 2 - 1) * r]);
  const bird = (x: number, y: number, s: number) => [
    stroke("brush", "foreground", 5, along(14, (t) => [x + t * 26 * s, y - Math.sin(t * Math.PI) * 14 * s + t * 6 * s])),
    stroke("brush", "foreground", 5, along(14, (t) => [x + 26 * s + t * 26 * s, y + 6 * s - Math.sin((1 - t) * Math.PI) * 14 * s])),
  ];
  return [
    stroke("highlighter", "chart-3", 12, along(40, (t) => [620 + (t % 0.5) * 2 * 160 * (Math.floor(t * 8) % 2 ? 1 : 0.2) + 0 + t * 40, 80 + t * 110]).map(([x, y], i) => [x + (i % 2) * 30, y] as [number, number]), false),
    stroke("brush", "chart-3", 11, sun(700, 140, 64)),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (i / 8) * Math.PI * 2;
      return stroke("brush", "chart-3", 7, [[700 + Math.cos(a) * 86, 140 + Math.sin(a) * 86], [700 + Math.cos(a) * 112, 140 + Math.sin(a) * 112]]);
    }),
    stroke("brush", "chart-2", 12, hill(470, 90, 0.2)),
    stroke("marker", "chart-2", 6, hill(520, 60, 1.6), false),
    stroke("brush", "chart-1", 8, [[120, 330], [180, 250], [225, 305], [270, 215], [350, 330]]),
    stroke("marker", "chart-1", 5, [[110, 345], [180, 355], [265, 348], [360, 345]], false),
    ...bird(310, 120, 1),
    ...bird(430, 70, 0.7),
    stroke("brush", "chart-4", 9, along(70, (t) => [90 + t * 330, 70 + Math.sin(t * Math.PI * 5) * 11 * (1 - t * 0.4)])),
    stroke("marker", "destructive", 5, along(22, (t) => [520 + Math.cos(t * Math.PI * 4) * (4 + t * 26), 360 + Math.sin(t * Math.PI * 4) * (4 + t * 26)]), false),
  ];
}

export default function Demo({ smoothing, background, sound }: { smoothing: number; background: PadBackground; sound: boolean }) {
  return <DrawingPad key={background} defaultStrokes={sample()} defaultBackground={background} smoothing={smoothing} sound={sound} />;
}
