import type { BlockMeta } from "@/gallery/types";
import { Dice } from "@/blocks/dice";

export const meta: BlockMeta = {
  slug: "dice",
  title: "Dice",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A tray of 3D dice. Drag to turn them, fling to roll, and they tumble and settle on random faces with the total announced.",
  controls: [
    { name: "count", label: "Dice", type: "range", min: 1, max: 3, default: 2 },
    { name: "size", label: "Size", type: "range", min: 40, max: 72, default: 56, unit: "px" },
    { name: "spin", label: "Spin", type: "range", min: 1, max: 5, default: 2, unit: " turns" },
  ],
};

export default function Demo({ count, size, spin }: { count: number; size: number; spin: number }) {
  return <Dice count={count} size={size} spin={spin} />;
}
