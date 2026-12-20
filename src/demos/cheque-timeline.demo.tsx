import type { BlockMeta } from "@/gallery/types";
import { ChequeTimeline } from "@/blocks/cheque-timeline";

export const meta: BlockMeta = {
  slug: "cheque-timeline",
  title: "Cheque timeline",
  category: "app-components",
  interaction: "Press",
  description: "One cheque's status history on a vertical line. Press the next step to add a node, or undo the last one within a short countdown.",
  controls: [
    { name: "undoSeconds", label: "Undo window", type: "range", min: 2, max: 12, default: 6, unit: "s" },
    { name: "currency", label: "Currency", type: "select", options: ["GBP", "USD", "EUR"], default: "GBP" },
  ],
};

export default function Demo({ undoSeconds, currency }: { undoSeconds: number; currency: string }) {
  return <ChequeTimeline undoSeconds={undoSeconds} currency={currency} />;
}
