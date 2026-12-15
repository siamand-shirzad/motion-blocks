import type { BlockMeta } from "@/gallery/types";
import { PillAccordion } from "@/blocks/pill-accordion";

export const meta: BlockMeta = {
  slug: "pill-accordion",
  title: "Pill accordion",
  category: "Navigation & layout",
  interaction: "Press",
  description: "Rounded pills that open into cards: the corners soften, the card lifts, and the answer pours out with a spring while the rest make room.",
  controls: [
    { name: "corner", label: "Open corner", type: "range", min: 6, max: 26, default: 20, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "multiple", label: "Allow several open", type: "boolean", default: false },
  ],
};

export default function Demo({ corner, bounce, multiple }: { corner: number; bounce: number; multiple: boolean }) {
  return <PillAccordion key={String(multiple)} corner={corner} bounce={bounce} multiple={multiple} />;
}
