import type { BlockMeta } from "@/gallery/types";
import { Piano } from "@/blocks/piano";

export const meta: BlockMeta = {
  slug: "piano",
  title: "Piano",
  category: "Media & players",
  interaction: "Press",
  description: "A playable two-octave keyboard with a built-in Web Audio synth. Press or glide across the keys, or focus it and play from your computer keys.",
  controls: [
    { name: "octaves", label: "Octaves", type: "range", min: 1, max: 2, default: 2 },
    { name: "wave", label: "Sound", type: "select", options: ["triangle", "sine", "square", "sawtooth"], default: "triangle" },
    { name: "release", label: "Release", type: "range", min: 50, max: 2000, step: 50, default: 600, unit: "ms" },
    { name: "volume", label: "Volume", type: "range", min: 0, max: 100, default: 60 },
  ],
};

export default function Demo({ octaves, wave, release, volume }: { octaves: number; wave: OscillatorType; release: number; volume: number }) {
  return <Piano octaves={octaves} wave={wave} release={release} volume={volume} />;
}
