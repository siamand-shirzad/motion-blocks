import type { BlockMeta } from "@/gallery/types";
import { AlertDialog } from "@/blocks/alert-dialog";

export const meta: BlockMeta = {
  slug: "alert-dialog",
  title: "Alert dialog",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The iOS alert in Liquid Glass: it scales down into place on a quick spring, buttons highlight and squeeze the glass, and you can slide between them before lifting.",
  controls: [
    { name: "layout", label: "Buttons", type: "select", options: ["horizontal", "stacked"], default: "horizontal" },
    { name: "destructive", label: "Destructive", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 20, unit: "px" },
  ],
};

export default function Demo({ layout, destructive, bounce, refraction }: { layout: "horizontal" | "stacked"; destructive: boolean; bounce: number; refraction: number }) {
  return <AlertDialog layout={layout} destructive={destructive} bounce={bounce} refraction={refraction} />;
}
