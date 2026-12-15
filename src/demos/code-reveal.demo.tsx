import type { BlockMeta } from "@/gallery/types";
import { CodeReveal, type CodeRevealCharset } from "@/blocks/code-reveal";

export const meta: BlockMeta = {
  slug: "code-reveal",
  title: "Code reveal",
  category: "Text & effects",
  interaction: "Hover",
  description: "A code card that stays scrambled until hovered or focused, then decodes line by line with each character flickering into place.",
  controls: [
    { name: "duration", label: "Duration", type: "range", min: 300, max: 3000, step: 50, default: 1100, unit: "ms" },
    { name: "flicker", label: "Flicker", type: "range", min: 0, max: 100, default: 50 },
    { name: "charset", label: "Glyphs", type: "select", options: ["symbols", "binary", "blocks"], default: "symbols" },
  ],
};

export default function Demo({ duration, flicker, charset }: { duration: number; flicker: number; charset: string }) {
  return <CodeReveal className="w-[21rem] max-w-full" duration={duration} flicker={flicker} charset={charset as CodeRevealCharset} />;
}
