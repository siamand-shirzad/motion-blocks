import type { BlockMeta } from "@/gallery/types";
import { BezierEditor } from "@/blocks/bezier-editor";

export const meta: BlockMeta = {
  slug: "bezier-editor",
  title: "Bezier editor",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "Shape a CSS easing curve by dragging two handles. A live preview runs the curve on a track, a second curve can be compared beside it, and presets, exact values and one-click CSS copy are built in.",
  controls: [
    { name: "duration", label: "Duration", type: "range", min: 300, max: 3000, step: 50, default: 1400, unit: "ms" },
    { name: "compare", label: "Compare two curves", type: "boolean", default: true },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ duration, compare, sound }: { duration: number; compare: boolean; sound: boolean }) {
  return <BezierEditor duration={duration} compare={compare} sound={sound} />;
}
