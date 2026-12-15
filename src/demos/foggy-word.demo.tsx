import type { BlockMeta } from "@/gallery/types";
import { FoggyWord } from "@/blocks/foggy-word";

export const meta: BlockMeta = {
  slug: "foggy-word",
  title: "Foggy word",
  category: "Text & effects",
  interaction: "Hover",
  description: "A word hidden in drifting fog that clears under the pointer like a wiped window, then mists over again. Focus it to clear the whole word.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 40, max: 200, default: 90, unit: "px" },
    { name: "blur", label: "Blur", type: "range", min: 2, max: 20, default: 9, unit: "px" },
    { name: "fog", label: "Fog", type: "range", min: 0, max: 100, default: 65 },
    { name: "word", label: "Word", type: "text", default: "Clarity" },
  ],
};

export default function Demo({ radius, blur, fog, word }: { radius: number; blur: number; fog: number; word: string }) {
  return <FoggyWord className="w-[20rem] max-w-full" word={word || "Clarity"} radius={radius} blur={blur} fog={fog} />;
}
