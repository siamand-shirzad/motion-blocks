import type { BlockMeta } from "@/gallery/types";
import { ChatGallery, type GalleryItem } from "@/blocks/chat-gallery";

export const meta: BlockMeta = {
  slug: "chat-gallery",
  title: "Chat gallery",
  category: "App components",
  interaction: "Press",
  description: "A chat media album that opens into a full-screen viewer with a shared-element zoom. Swipe or use arrow keys to page; drag down to dismiss.",
  controls: [
    { name: "count", label: "Photos", type: "range", min: 1, max: 7, default: 5 },
    { name: "width", label: "Album width", type: "range", min: 200, max: 320, step: 10, default: 260, unit: "px" },
  ],
};

const ALL: GalleryItem[] = [
  { id: "p1", hue: 55, scene: "sun", caption: "Dock 2, 7:10 AM" },
  { id: "p2", hue: 200, scene: "ridge", caption: "Pallets staged for Harbor Lofts" },
  { id: "p3", hue: 330, scene: "dunes", caption: "Damaged corner, aisle 4" },
  { id: "p4", hue: 150, scene: "stripes", caption: "New ceiling tile samples" },
  { id: "p5", hue: 20, scene: "sun", caption: "Loaded and strapped" },
  { id: "p6", hue: 260, scene: "ridge", caption: "Site entrance" },
  { id: "p7", hue: 100, scene: "dunes", caption: "Signed delivery note" },
];

export default function Demo({ count, width }: { count: number; width: number }) {
  return <ChatGallery items={ALL.slice(0, count)} width={width} sender="Maya Kline" />;
}
