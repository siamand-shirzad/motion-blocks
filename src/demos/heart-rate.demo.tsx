import type { BlockMeta } from "@/gallery/types";
import { HeartRate } from "@/blocks/heart-rate";

export const meta: BlockMeta = {
  slug: "heart-rate",
  title: "Heart rate",
  category: "Data & charts",
  interaction: "Hover",
  description: "A live ECG trace with a beating BPM readout. Hover the trace to freeze it and read the rate of any single beat.",
  controls: [
    { name: "bpm", label: "Resting BPM", type: "range", min: 45, max: 140, default: 72 },
    { name: "window", label: "Window", type: "range", min: 2, max: 8, step: 0.5, default: 4, unit: "s" },
    { name: "glow", label: "Glow", type: "range", min: 0, max: 100, default: 50 },
    { name: "tone", label: "Colour", type: "select", options: ["destructive", "primary", "success"], default: "destructive" },
  ],
};

const TONES = ["destructive", "primary", "success"] as const;

export default function Demo({ bpm, window, glow, tone }: { bpm: number; window: number; glow: number; tone: string }) {
  const t = TONES.find((x) => x === tone) ?? "destructive";
  return <HeartRate bpm={bpm} window={window} glow={glow} tone={t} label="Resting heart rate" height={88} />;
}
