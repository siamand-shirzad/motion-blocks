import type { BlockMeta } from "@/gallery/types";
import { FileWheel } from "@/blocks/file-wheel";

export const meta: BlockMeta = {
  slug: "file-wheel",
  title: "File wheel",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A drum picker for files: drag, flick or scroll the wheel and it rolls to rest with one file in the lens, whose details slide in beside it. Arrow keys step it too.",
  controls: [
    { name: "curvature", label: "Curvature", type: "range", min: 10, max: 30, default: 20, unit: "°" },
    { name: "momentum", label: "Momentum", type: "range", min: 0, max: 100, default: 50 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
  ],
};

export default function Demo({ curvature, momentum, bounce }: { curvature: number; momentum: number; bounce: number }) {
  return <FileWheel curvature={curvature} momentum={momentum} bounce={bounce} />;
}
