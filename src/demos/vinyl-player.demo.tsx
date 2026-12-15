import type { BlockMeta } from "@/gallery/types";
import { VinylPlayer } from "@/blocks/vinyl-player";

export const meta: BlockMeta = {
  slug: "vinyl-player",
  title: "Vinyl player",
  category: "Media & players",
  interaction: "Press",
  description: "A record sleeve that slides its disc out and drops the tonearm when you press play; the platter spins up and winds down like the real thing.",
  controls: [
    { name: "rpm", label: "Speed", type: "range", min: 16, max: 78, default: 33, unit: "rpm" },
    { name: "slide", label: "Slide out", type: "range", min: 20, max: 80, default: 55, unit: "%" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ rpm, slide, bounce }: { rpm: number; slide: number; bounce: number }) {
  return <VinylPlayer title="Night Drive" artist="Halcyon Bay" rpm={rpm} slide={slide} bounce={bounce} />;
}
