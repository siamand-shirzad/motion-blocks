import type { BlockMeta } from "@/gallery/types";
import { Coin } from "@/blocks/coin";

export const meta: BlockMeta = {
  slug: "coin",
  title: "Coin",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A coin you flick upward to toss. It spins in 3D, rises toward you and lands on heads or tails with a little bounce, keeping a running tally.",
  controls: [
    { name: "spins", label: "Spins", type: "range", min: 2, max: 14, default: 6 },
    { name: "height", label: "Toss height", type: "range", min: 40, max: 140, default: 90, unit: "px" },
    { name: "size", label: "Size", type: "range", min: 56, max: 112, default: 80, unit: "px" },
  ],
};

export default function Demo({ spins, height, size }: { spins: number; height: number; size: number }) {
  return <Coin spins={spins} height={height} size={size} />;
}
