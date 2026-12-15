import type { BlockMeta } from "@/gallery/types";
import { AlbumShelf } from "@/blocks/album-shelf";

export const meta: BlockMeta = {
  slug: "album-shelf",
  title: "Album shelf",
  category: "Media & players",
  interaction: "Hover",
  description: "Records leaning in a row like sleeves in a crate. Hover one and it turns to face you and rises while the rest slide aside; press to pick it.",
  controls: [
    { name: "overlap", label: "Spacing", type: "range", min: 14, max: 26, default: 26, unit: "px" },
    { name: "tilt", label: "Lean", type: "range", min: 0, max: 60, default: 38, unit: "°" },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 24, default: 14, unit: "px" },
  ],
};

export default function Demo({ overlap, tilt, lift }: { overlap: number; tilt: number; lift: number }) {
  return <AlbumShelf overlap={overlap} tilt={tilt} lift={lift} />;
}
