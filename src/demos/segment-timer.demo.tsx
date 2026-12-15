import type { BlockMeta } from "@/gallery/types";
import { SegmentTimer } from "@/blocks/segment-timer";

export const meta: BlockMeta = {
  slug: "segment-timer",
  title: "Segment timer",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A countdown dial: drag around the ring to set the time and watch segments light up, then press start and they go out one by one.",
  controls: [
    { name: "segments", label: "Segments", type: "range", min: 12, max: 90, default: 60 },
    { name: "max", label: "Full ring", type: "range", min: 5, max: 120, step: 5, default: 60, unit: "min" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 55 },
    { name: "speed", label: "Demo speed", type: "range", min: 1, max: 60, default: 10, unit: "×" },
  ],
};

export default function Demo({ segments, max, bounce, speed }: { segments: number; max: number; bounce: number; speed: number }) {
  return <SegmentTimer key={max} max={max} defaultMinutes={Math.min(25, max)} segments={segments} bounce={bounce} speed={speed} />;
}
