import { Mic } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { WaveLoader } from "@/blocks/wave-loader";

export const meta: BlockMeta = {
  slug: "wave-loader",
  title: "Wave loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "Bars that rise and fall in a travelling wave, as an audio waveform or an equaliser. Good for voice, audio and transcription states.",
  controls: [
    { name: "bars", label: "Bars", type: "range", min: 3, max: 24, default: 9 },
    { name: "height", label: "Height", type: "range", min: 16, max: 72, default: 40, unit: "px" },
    { name: "duration", label: "Cycle", type: "range", min: 0.5, max: 2.5, step: 0.1, default: 1.1, unit: "s" },
    { name: "anchor", label: "Anchor", type: "select", options: ["mirror", "floor"], default: "mirror" },
  ],
};

export default function Demo({ bars, height, duration, anchor }: { bars: number; height: number; duration: number; anchor: "mirror" | "floor" }) {
  return (
    <div className="flex w-72 items-center gap-3 rounded-2xl border bg-card p-3 pe-4 shadow-card">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Mic className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Transcribing</p>
        <p className="text-xs text-muted-foreground">Standup notes · 0:42</p>
      </div>
      <WaveLoader bars={bars} height={height} duration={duration} anchor={anchor} label="Transcribing audio" />
    </div>
  );
}
