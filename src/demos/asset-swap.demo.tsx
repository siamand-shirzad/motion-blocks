import type { BlockMeta } from "@/gallery/types";
import { AssetSwap } from "@/blocks/asset-swap";

export const meta: BlockMeta = {
  slug: "asset-swap",
  title: "Asset swap",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A pay / get converter. Press the round button and it spins while the two rows trade places; Convert runs a pending-then-done sequence.",
  controls: [
    { name: "spin", label: "Spin", type: "select", options: ["half", "full"], default: "half" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "showRate", label: "Rate line", type: "boolean", default: true },
  ],
};

export default function Demo({ spin, bounce, showRate }: { spin: "half" | "full"; bounce: number; showRate: boolean }) {
  return <AssetSwap spin={spin} bounce={bounce} showRate={showRate} />;
}
