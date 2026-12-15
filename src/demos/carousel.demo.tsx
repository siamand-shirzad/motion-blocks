import type { BlockMeta } from "@/gallery/types";
import { Carousel } from "@/blocks/carousel";

export const meta: BlockMeta = {
  slug: "carousel",
  title: "Carousel",
  category: "Navigation & layout",
  interaction: "Swipe",
  description: "Centred slides you swipe or flick through; the track keeps your speed and settles on the nearest slide. Arrow keys, dots and buttons step it too.",
  controls: [
    { name: "gap", label: "Gap", type: "range", min: 0, max: 32, default: 12, unit: "px" },
    { name: "sideScale", label: "Side scale", type: "range", min: 70, max: 100, default: 88, unit: "%" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ gap, sideScale, bounce }: { gap: number; sideScale: number; bounce: number }) {
  return <Carousel gap={gap} sideScale={sideScale} bounce={bounce} label="Trips" />;
}
