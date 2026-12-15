import type { BlockMeta } from "@/gallery/types";
import { ProgressiveBlur } from "@/blocks/progressive-blur";

export const meta: BlockMeta = {
  slug: "progressive-blur",
  title: "Progressive blur",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "A media card whose lower edge melts into a graduated blur; hover it and the blur rises on a spring to reveal the description and an action.",
  controls: [
    { name: "layers", label: "Layers", type: "range", min: 2, max: 10, default: 6 },
    { name: "blur", label: "Max blur", type: "range", min: 2, max: 40, default: 16, unit: "px" },
    { name: "rest", label: "Rest height", type: "range", min: 20, max: 60, default: 38, unit: "%" },
  ],
};

export default function Demo({ layers, blur, rest }: { layers: number; blur: number; rest: number }) {
  return <ProgressiveBlur className="w-[18rem] max-w-full" layers={layers} blur={blur} rest={rest} />;
}
