import type { BlockMeta } from "@/gallery/types";
import { InvoiceSteps } from "@/blocks/invoice-steps";

export const meta: BlockMeta = {
  slug: "invoice-steps",
  title: "Invoice steps",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "Write an invoice in four stages: customer, lines, terms, then issue. The rail fills as you go, and the total updates when a quantity changes.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return (
    <div className="flex w-full justify-center">
      <InvoiceSteps bounce={bounce} />
    </div>
  );
}
