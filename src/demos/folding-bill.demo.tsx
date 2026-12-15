import type { BlockMeta } from "@/gallery/types";
import { FoldingBill } from "@/blocks/folding-bill";

export const meta: BlockMeta = {
  slug: "folding-bill",
  title: "Folding bill",
  category: "Cards & surfaces",
  interaction: "Drag",
  description: "A restaurant bill folded in three. Drag it down to unfold the panels in 3D and drag up to fold it away again; the button does the same from the keyboard.",
  controls: [
    { name: "panelHeight", label: "Panel height", type: "range", min: 52, max: 84, default: 64, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "shade", label: "Crease shade", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ panelHeight, bounce, shade }: { panelHeight: number; bounce: number; shade: number }) {
  return <FoldingBill panelHeight={panelHeight} bounce={bounce} shade={shade} />;
}
