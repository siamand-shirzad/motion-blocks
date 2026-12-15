import type { BlockMeta } from "@/gallery/types";
import { SpecInspector } from "@/blocks/spec-inspector";

export const meta: BlockMeta = {
  slug: "spec-inspector",
  title: "Spec inspector",
  category: "Cards & surfaces",
  interaction: "Drag",
  description: "Drag a magnifying lens over a product drawing; it snaps to parts magnetically and the spec sheet beside it swaps to that part's figures.",
  controls: [
    { name: "magnet", label: "Magnet", type: "range", min: 0, max: 100, default: 60 },
    { name: "zoom", label: "Zoom", type: "range", min: 1, max: 3, step: 0.1, default: 2, unit: "×" },
    { name: "lensSize", label: "Lens size", type: "range", min: 40, max: 80, default: 56, unit: "px" },
  ],
};

export default function Demo({ magnet, zoom, lensSize }: { magnet: number; zoom: number; lensSize: number }) {
  return <SpecInspector magnet={magnet} zoom={zoom} lensSize={lensSize} />;
}
