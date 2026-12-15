import type { BlockMeta } from "@/gallery/types";
import { ActionSheet } from "@/blocks/action-sheet";

export const meta: BlockMeta = {
  slug: "action-sheet",
  title: "Action sheet",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The iOS sheet of choices in Liquid Glass. Rows highlight and the glass squeezes under your finger; slide across rows before lifting, or flick the sheet down to cancel.",
  controls: [
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 600, default: 420 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "squeeze", label: "Press squeeze", type: "range", min: 0, max: 10, step: 0.5, default: 3, unit: "%" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 22, unit: "px" },
  ],
};

export default function Demo({ stiffness, bounce, squeeze, refraction }: { stiffness: number; bounce: number; squeeze: number; refraction: number }) {
  return <ActionSheet stiffness={stiffness} bounce={bounce} squeeze={squeeze} refraction={refraction} />;
}
