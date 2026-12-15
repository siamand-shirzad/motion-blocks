import type { BlockMeta } from "@/gallery/types";
import { Signature } from "@/blocks/signature";

export const meta: BlockMeta = {
  slug: "signature",
  title: "Signature",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A signature pad with pen-like ink that thins when you move fast. Undo, clear, replay the signature stroke by stroke, or type your name instead.",
  controls: [
    { name: "weight", label: "Nib", type: "range", min: 1, max: 7, step: 0.5, default: 3, unit: "px" },
    { name: "smoothing", label: "Smoothing", type: "range", min: 0, max: 100, default: 55 },
    { name: "ink", label: "Ink", type: "select", options: ["foreground", "primary"], default: "foreground" },
  ],
};

export default function Demo({ weight, smoothing, ink }: { weight: number; smoothing: number; ink: "foreground" | "primary" }) {
  return <Signature weight={weight} smoothing={smoothing} ink={ink} label="Client signature" />;
}
