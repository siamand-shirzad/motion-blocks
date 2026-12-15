import type { BlockMeta } from "@/gallery/types";
import { TraceLoader } from "@/blocks/trace-loader";

export const meta: BlockMeta = {
  slug: "trace-loader",
  title: "Trace loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "A comet of light that laps an outline (square, circle or infinity) with a fading tail. A calm spinner for buttons, tiles and empty states.",
  controls: [
    { name: "shape", label: "Shape", type: "select", options: ["square", "circle", "infinity"], default: "square" },
    { name: "duration", label: "Lap", type: "range", min: 0.6, max: 4, step: 0.1, default: 1.6, unit: "s" },
    { name: "tail", label: "Tail", type: "range", min: 10, max: 70, default: 35, unit: "%" },
    { name: "stroke", label: "Stroke", type: "range", min: 1, max: 6, step: 0.5, default: 3 },
  ],
};

export default function Demo({ shape, duration, tail, stroke }: { shape: "square" | "circle" | "infinity"; duration: number; tail: number; stroke: number }) {
  return (
    <div className="flex items-center gap-8">
      <TraceLoader shape={shape} size={64} duration={duration} tail={tail} stroke={stroke} label="Syncing workspace" />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Syncing workspace</p>
        <p className="text-xs text-muted-foreground">128 of 342 files</p>
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <TraceLoader shape={shape} size={16} duration={duration} tail={tail} stroke={stroke * 1.4} label="Indexing" />
          Indexing search
        </div>
      </div>
    </div>
  );
}
