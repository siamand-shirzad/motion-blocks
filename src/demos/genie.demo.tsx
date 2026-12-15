import type { BlockMeta } from "@/gallery/types";
import { Genie } from "@/blocks/genie";

export const meta: BlockMeta = {
  slug: "genie",
  title: "Genie",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "A window that pours itself into its dock icon when you press minimize, and flows back out when you press the icon. Built from staggered slices, no canvas.",
  controls: [
    { name: "slices", label: "Slices", type: "range", min: 6, max: 36, default: 18 },
    { name: "duration", label: "Duration", type: "range", min: 250, max: 1200, step: 10, default: 520, unit: "ms" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 120, default: 55, unit: "%" },
  ],
};

export default function Demo({ slices, duration, stagger }: { slices: number; duration: number; stagger: number }) {
  return <Genie slices={slices} duration={duration} stagger={stagger} />;
}
