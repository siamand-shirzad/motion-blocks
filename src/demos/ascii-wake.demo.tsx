import type { BlockMeta } from "@/gallery/types";
import { AsciiWake, type AsciiWakeCharset } from "@/blocks/ascii-wake";

export const meta: BlockMeta = {
  slug: "ascii-wake",
  title: "ASCII wake",
  category: "Text & effects",
  interaction: "Hover",
  description: "A calm, breathing field of ASCII characters that churns into denser glyphs behind the pointer and settles back. A quiet backdrop for developer pages.",
  controls: [
    { name: "cell", label: "Cell size", type: "range", min: 9, max: 20, default: 13, unit: "px" },
    { name: "radius", label: "Radius", type: "range", min: 16, max: 120, default: 46, unit: "px" },
    { name: "decay", label: "Settle speed", type: "range", min: 0, max: 100, default: 45 },
    { name: "charset", label: "Glyphs", type: "select", options: ["classic", "blocks", "binary"], default: "classic" },
  ],
};

export default function Demo({ cell, radius, decay, charset }: { cell: number; radius: number; decay: number; charset: string }) {
  return <AsciiWake className="w-[20rem] max-w-full" cell={cell} radius={radius} decay={decay} charset={charset as AsciiWakeCharset} />;
}
