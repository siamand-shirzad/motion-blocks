import type { BlockMeta } from "@/gallery/types";
import { Folder } from "@/blocks/folder";

export const meta: BlockMeta = {
  slug: "folder",
  title: "Folder",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "A folder whose front flap tips open on hover or focus while the papers inside rise and fan out. Press it to pin it open.",
  controls: [
    { name: "tilt", label: "Flap tilt", type: "range", min: 0, max: 60, default: 32, unit: "°" },
    { name: "spread", label: "Rise", type: "range", min: 0, max: 40, default: 26, unit: "px" },
    { name: "count", label: "Papers", type: "range", min: 1, max: 4, default: 3 },
  ],
};

export default function Demo({ tilt, spread, count }: { tilt: number; spread: number; count: number }) {
  return <Folder tilt={tilt} spread={spread} count={count} />;
}
