import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { WakeSlider } from "@/blocks/wake-slider";

export const meta: BlockMeta = {
  slug: "wake-slider",
  title: "Wake slider",
  category: "Media & players",
  interaction: "Drag",
  description: "A scrubber whose thumb leaves a fading wake that grows with speed and stretches the thumb along its path. Good for timelines and seek bars.",
  controls: [
    { name: "wake", label: "Wake length", type: "range", min: 0, max: 200, default: 120, unit: "px" },
    { name: "squash", label: "Stretch", type: "range", min: 0, max: 100, default: 50 },
    { name: "step", label: "Step", type: "range", min: 1, max: 60, default: 1, unit: "s" },
  ],
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const LENGTH = 47 * 60 + 12;

export default function Demo({ wake, squash, step }: { wake: number; squash: number; step: number }) {
  const [time, setTime] = useState(754);
  return (
    <div className="flex w-full max-w-xs flex-col gap-2 rounded-2xl border bg-card p-4 shadow-card">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">Episode 112 · Designing for calm</p>
        <p className="truncate text-xs text-muted-foreground">The Interface Hour</p>
      </div>
      <WakeSlider value={time} onChange={setTime} min={0} max={LENGTH} step={step} wake={wake} squash={squash} label="Playback position" format={clock} />
      <div dir="ltr" className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{clock(time)}</span>
        <span>−{clock(LENGTH - time)}</span>
      </div>
    </div>
  );
}
