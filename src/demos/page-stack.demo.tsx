import type { BlockMeta } from "@/gallery/types";
import { PageStack } from "@/blocks/page-stack";

export const meta: BlockMeta = {
  slug: "page-stack",
  title: "Page stack",
  category: "iOS & Liquid Glass",
  interaction: "Swipe",
  description: "iOS push and pop navigation with the parallax slide. Tap a row to push; swipe right to drag the page back, and a flick decides whether it pops or snaps home.",
  controls: [
    { name: "parallax", label: "Parallax", type: "range", min: 0, max: 0.5, step: 0.05, default: 0.3 },
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 700, default: 420 },
    { name: "dim", label: "Dim", type: "range", min: 0, max: 0.4, step: 0.02, default: 0.12 },
    { name: "edgeOnly", label: "Edge swipe only", type: "boolean", default: false },
  ],
};

export default function Demo({ parallax, stiffness, dim, edgeOnly }: { parallax: number; stiffness: number; dim: number; edgeOnly: boolean }) {
  return <PageStack parallax={parallax} stiffness={stiffness} dim={dim} edgeOnly={edgeOnly} />;
}
