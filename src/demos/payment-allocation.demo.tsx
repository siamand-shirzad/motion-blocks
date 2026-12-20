import type { BlockMeta } from "@/gallery/types";
import { PaymentAllocation } from "@/blocks/payment-allocation";

export const meta: BlockMeta = {
  slug: "payment-allocation",
  title: "Payment allocation",
  category: "app-components",
  interaction: "Type",
  description: "A receipt dialog that spreads one payment across open invoices oldest first. Override any row by hand; leftover becomes on-account credit and over-allocation shakes.",
  controls: [
    { name: "defaultAmount", label: "Amount received", type: "range", min: 500, max: 9000, step: 50, default: 5000 },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP"], default: "USD" },
  ],
};

export default function Demo({ defaultAmount, currency }: { defaultAmount: number; currency: string }) {
  return <PaymentAllocation key={defaultAmount} defaultAmount={defaultAmount} currency={currency} />;
}
