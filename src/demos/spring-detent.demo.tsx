import type { BlockMeta } from "@/gallery/types";
import { SpringDetent } from "@/blocks/spring-detent";

export const meta: BlockMeta = {
  slug: "spring-detent",
  title: "Spring detent",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "Drag the sheet handle to snap between Peek, Half, and Full detents with rubber-band overscroll past the ends, or tap the stop pills directly.",
  controls: [{ name: "stiffness", label: "Stiffness", type: "range", min: 0, max: 100, default: 62 }],
};

export default function Demo({ stiffness }: { stiffness: number }) {
  return <SpringDetent stiffness={stiffness} />;
}
