import type { BlockMeta } from "@/gallery/types";
import { ControlCenter } from "@/blocks/control-center";

export const meta: BlockMeta = {
  slug: "control-center",
  title: "Control Center",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "iOS Control Center in Liquid Glass. Toggles squeeze when pressed, the pills are sliders, and the connectivity and Now Playing modules morph out of their spot into a full panel.",
  controls: [
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 600, default: 380 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "squeeze", label: "Press squeeze", type: "range", min: 0, max: 15, default: 8, unit: "%" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 16, unit: "px" },
  ],
};

export default function Demo({ stiffness, bounce, squeeze, refraction }: { stiffness: number; bounce: number; squeeze: number; refraction: number }) {
  return <ControlCenter stiffness={stiffness} bounce={bounce} squeeze={squeeze} refraction={refraction} />;
}
