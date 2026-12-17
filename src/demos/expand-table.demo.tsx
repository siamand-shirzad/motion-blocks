import type { BlockMeta } from "@/gallery/types";
import { ExpandTable } from "@/blocks/expand-table";

export const meta: BlockMeta = {
  slug: "expand-table",
  title: "Expandable invoices",
  category: "App components",
  interaction: "Press",
  layout: "wide",
  description: "An invoice table whose rows open into their lines. Sort by total; the open row eases shut when you pick another.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 24 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return <ExpandTable bounce={bounce} />;
}
