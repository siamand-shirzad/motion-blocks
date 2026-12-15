import type { BlockMeta } from "@/gallery/types";
import { WaveTrim } from "@/blocks/wave-trim";

export const meta: BlockMeta = {
  slug: "wave-trim",
  title: "Wave trim",
  category: "Media & players",
  interaction: "Drag",
  description: "Trim an audio clip by dragging the handles of a selection over its waveform, or slide the whole selection; press play to preview the cut.",
  controls: [
    { name: "minLength", label: "Min length", type: "range", min: 1, max: 10, default: 2, unit: "s" },
    { name: "bars", label: "Bars", type: "range", min: 24, max: 96, default: 64 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 16, default: 12, unit: "px" },
  ],
};

export default function Demo({ minLength, bars, corner }: { minLength: number; bars: number; corner: number }) {
  return <WaveTrim label="Interview – take 2" duration={30} minLength={minLength} bars={bars} corner={corner} />;
}
