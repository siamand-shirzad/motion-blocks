import type { BlockMeta } from "@/gallery/types";
import { OptionWheel } from "@/blocks/option-wheel";

export const meta: BlockMeta = {
  slug: "option-wheel",
  title: "Option wheel",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A horizontal dial of options that turns like a drum. Drag or flick it and it springs one option under the notch; tap, scroll or use the arrow keys too.",
  controls: [
    { name: "curve", label: "Curve", type: "range", min: 0, max: 40, default: 24, unit: "°" },
    { name: "itemWidth", label: "Option width", type: "range", min: 80, max: 140, default: 104, unit: "px" },
    { name: "ticks", label: "Ruler ticks", type: "boolean", default: true },
  ],
};

export default function Demo({ curve, itemWidth, ticks }: { curve: number; itemWidth: number; ticks: boolean }) {
  return (
    <div className="flex w-full max-w-80 flex-col items-center gap-3">
      <p className="text-sm font-medium">Team stand-up</p>
      <OptionWheel label="Repeats" curve={curve} itemWidth={itemWidth} ticks={ticks} defaultValue={2} />
    </div>
  );
}
