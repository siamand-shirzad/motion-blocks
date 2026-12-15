import type { BlockMeta } from "@/gallery/types";
import { Smudge } from "@/blocks/smudge";

export const meta: BlockMeta = {
  slug: "smudge",
  title: "Smudge",
  category: "Text & effects",
  interaction: "Hover",
  description: "A wet-paint poster that smears under the pointer like a fingertip through gouache, then slowly heals. Good for playful campaign headers.",
  controls: [
    { name: "brush", label: "Brush", type: "range", min: 20, max: 120, default: 56, unit: "px" },
    { name: "strength", label: "Strength", type: "range", min: 0, max: 100, default: 70 },
    { name: "heal", label: "Heal speed", type: "range", min: 0, max: 100, default: 30 },
    { name: "text", label: "Text", type: "text", default: "Wet paint" },
  ],
};

export default function Demo({ brush, strength, heal, text }: { brush: number; strength: number; heal: number; text: string }) {
  return <Smudge className="w-[20rem] max-w-full" text={text || "Wet paint"} brush={brush} strength={strength} heal={heal} />;
}
