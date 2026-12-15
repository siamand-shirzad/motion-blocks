import type { BlockMeta } from "@/gallery/types";
import { FaqFrames } from "@/blocks/faq-frames";

export const meta: BlockMeta = {
  slug: "faq-frames",
  title: "FAQ frames",
  category: "Navigation & layout",
  interaction: "Press",
  description: "Questions in separate cards. Opening one snaps a viewfinder frame onto it, corner brackets springing in from outside, while the others step back.",
  controls: [
    { name: "bracket", label: "Bracket", type: "range", min: 8, max: 32, default: 16, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 14, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ bracket, corner, bounce }: { bracket: number; corner: number; bounce: number }) {
  return <FaqFrames bracket={bracket} corner={corner} bounce={bounce} />;
}
