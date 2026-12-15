import type { BlockMeta } from "@/gallery/types";
import { Metaballs } from "@/blocks/metaballs";

export const meta: BlockMeta = {
  slug: "metaballs",
  title: "Metaballs",
  category: "Text & effects",
  interaction: "Hover",
  description: "Soft blobs of colour that drift and melt into each other; a blob rides the pointer so you can pull them apart and merge them again.",
  controls: [
    { name: "count", label: "Blobs", type: "range", min: 1, max: 9, default: 5 },
    { name: "size", label: "Size", type: "range", min: 16, max: 60, default: 34, unit: "px" },
    { name: "goo", label: "Goo", type: "range", min: 0, max: 100, default: 55 },
    { name: "speed", label: "Speed", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ count, size, goo, speed }: { count: number; size: number; goo: number; speed: number }) {
  return <Metaballs className="w-[20rem] max-w-full" count={count} size={size} goo={goo} speed={speed} />;
}
