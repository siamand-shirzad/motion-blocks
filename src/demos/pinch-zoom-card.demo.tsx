import type { BlockMeta } from "@/gallery/types";
import { PinchZoomCard } from "@/blocks/pinch-zoom-card";

export const meta: BlockMeta = {
  slug: "pinch-zoom-card",
  title: "Pinch zoom card",
  category: "lists-gestures",
  section: "Swipe & drag",
  interaction: "Drag",
  tags: ["pinch", "zoom", "pan", "photo", "touch"],
  description: "A framed illustration you can pinch to zoom and drag to pan, with reset controls and keyboard shortcuts.",
  controls: [
    { name: "maxZoom", label: "Max zoom", type: "range", min: 1.5, max: 4, step: 0.5, default: 3, unit: "×" },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 20, unit: "px" },
  ],
};

export default function Demo({ maxZoom, corner }: { maxZoom: number; corner: number }) {
  return <PinchZoomCard maxZoom={maxZoom} corner={corner} />;
}
