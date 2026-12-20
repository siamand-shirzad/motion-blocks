import type { BlockMeta } from "@/gallery/types";
import { ReceivablesWorklist } from "@/blocks/receivables-worklist";

export const meta: BlockMeta = {
  slug: "receivables-worklist",
  title: "Receivables worklist",
  category: "app-components",
  interaction: "Press",
  description: "A ranked collection worklist with promised-date chips and a follow-up dialog. Swipe a row for quick actions; logging a promise re-ranks the account.",
  controls: [
    { name: "swipeDistance", label: "Swipe distance", type: "range", min: 20, max: 100, default: 50, unit: "px" },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP"], default: "USD" },
  ],
};

export default function Demo({ swipeDistance, currency }: { swipeDistance: number; currency: string }) {
  return <ReceivablesWorklist swipeDistance={swipeDistance} currency={currency} />;
}
