import type { BlockMeta } from "@/gallery/types";
import { InvoicePaper } from "@/blocks/invoice-paper";

export const meta: BlockMeta = {
  slug: "invoice-paper",
  title: "Invoice paper",
  category: "App components",
  interaction: "Press",
  description: "A printable A4 invoice sheet that scales to fit its container, with the amount in words, zoom and a Print button that prints only the sheet.",
  layout: "wide",
  controls: [
    { name: "currency", label: "Currency", type: "select", options: ["GBP", "USD", "EUR"], default: "GBP" },
    { name: "rtl", label: "Right-to-left sheet", type: "boolean", default: false },
    { name: "showToolbar", label: "Toolbar", type: "boolean", default: true },
  ],
};

export default function Demo({ currency, rtl, showToolbar }: { currency: string; rtl: boolean; showToolbar: boolean }) {
  return (
    <div className="w-full max-w-3xl">
      <InvoicePaper currency={currency} dir={rtl ? "rtl" : "ltr"} showToolbar={showToolbar} />
    </div>
  );
}
