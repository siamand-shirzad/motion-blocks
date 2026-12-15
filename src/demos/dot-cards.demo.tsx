import type { BlockMeta } from "@/gallery/types";
import { DotCards } from "@/blocks/dot-cards";

export const meta: BlockMeta = {
  slug: "dot-cards",
  title: "Dot cards",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "Stat cards printed on a fine dot grid. A spotlight follows the pointer, swelling and tinting the dots beneath it as the card lifts.",
  controls: [
    { name: "gap", label: "Dot spacing", type: "range", min: 6, max: 20, default: 10, unit: "px" },
    { name: "spotlight", label: "Spotlight", type: "range", min: 40, max: 180, default: 90, unit: "px" },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 8, default: 3, unit: "px" },
  ],
};

export default function Demo({ gap, spotlight, lift }: { gap: number; spotlight: number; lift: number }) {
  return <DotCards gap={gap} spotlight={spotlight} lift={lift} />;
}
