import type { BlockMeta } from "@/gallery/types";
import { LineSphere } from "@/blocks/line-sphere";

export const meta: BlockMeta = {
  slug: "line-sphere",
  title: "Line sphere",
  category: "Data & charts",
  interaction: "Hover",
  description: "A wireframe globe of latitude and longitude lines that turns slowly and leans toward the pointer, lighting the lines beneath it.",
  controls: [
    { name: "lines", label: "Lines", type: "range", min: 4, max: 24, default: 12 },
    { name: "tilt", label: "Lean", type: "range", min: 0, max: 100, default: 60 },
    { name: "speed", label: "Idle speed", type: "range", min: 0, max: 100, default: 25 },
    { name: "spotlight", label: "Spotlight", type: "boolean", default: true },
  ],
};

export default function Demo({ lines, tilt, speed, spotlight }: { lines: number; tilt: number; speed: number; spotlight: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <LineSphere lines={lines} tilt={tilt} speed={speed} spotlight={spotlight} size={200} />
      <p className="text-xs text-muted-foreground">Hover to steer</p>
    </div>
  );
}
