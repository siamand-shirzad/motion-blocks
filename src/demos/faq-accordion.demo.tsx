import type { BlockMeta } from "@/gallery/types";
import { FaqAccordion } from "@/blocks/faq-accordion";

export const meta: BlockMeta = {
  slug: "faq-accordion",
  title: "FAQ accordion",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A hairline FAQ list. A soft highlight follows the pointer between rows; pressing a question swings its plus into a minus and the answer's words rise in.",
  controls: [
    { name: "showNumbers", label: "Numbers", type: "boolean", default: true },
    { name: "multiple", label: "Allow several open", type: "boolean", default: false },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
  ],
};

export default function Demo({ showNumbers, multiple, bounce }: { showNumbers: boolean; multiple: boolean; bounce: number }) {
  return <FaqAccordion key={String(multiple)} showNumbers={showNumbers} multiple={multiple} bounce={bounce} />;
}
