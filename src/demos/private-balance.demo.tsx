import type { BlockMeta } from "@/gallery/types";
import { PrivateBalance } from "@/blocks/private-balance";

export const meta: BlockMeta = {
  slug: "private-balance",
  title: "Private balance",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "A balance card that hides its figures until you press the eye; digits scramble into place, then fold away again when the auto-hide ring runs out.",
  controls: [
    { name: "autoHide", label: "Auto-hide", type: "range", min: 0, max: 12, default: 6, unit: "s" },
    { name: "scramble", label: "Scramble", type: "range", min: 0, max: 1500, step: 50, default: 700, unit: "ms" },
    { name: "mask", label: "Mask", type: "select", options: ["dots", "blur"], default: "dots" },
  ],
};

export default function Demo({ autoHide, scramble, mask }: { autoHide: number; scramble: number; mask: "dots" | "blur" }) {
  return <PrivateBalance autoHide={autoHide} scramble={scramble} mask={mask} />;
}
