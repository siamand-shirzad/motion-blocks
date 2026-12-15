import type { BlockMeta } from "@/gallery/types";
import { CoverPlayer } from "@/blocks/cover-player";

export const meta: BlockMeta = {
  slug: "cover-player",
  title: "Cover player",
  category: "Media & players",
  interaction: "Press",
  description: "A now-playing card whose album cover swells forward when you press play and sits back when paused; skipping slides the next cover in from the side you went.",
  controls: [
    { name: "pausedScale", label: "Paused size", type: "range", min: 50, max: 100, default: 78, unit: "%" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 40, default: 18, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ pausedScale, corner, bounce }: { pausedScale: number; corner: number; bounce: number }) {
  return <CoverPlayer pausedScale={pausedScale} corner={corner} bounce={bounce} />;
}
