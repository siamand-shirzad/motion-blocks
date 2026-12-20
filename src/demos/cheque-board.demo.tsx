import type { BlockMeta } from "@/gallery/types";
import { ChequeBoard } from "@/blocks/cheque-board";

export const meta: BlockMeta = {
  slug: "cheque-board",
  title: "Cheque board",
  category: "app-components",
  interaction: "Drag",
  description: "Cheques on a four-column board. Drag a card between In hand, Deposited, Cleared and Bounced; guard dialogs ask for a reason or confirmation where the move matters.",
  layout: "wide",
  controls: [{ name: "currency", label: "Currency", type: "select", options: ["GBP", "USD", "EUR"], default: "GBP" }],
};

export default function Demo({ currency }: { currency: string }) {
  return (
    <div className="w-full max-w-5xl">
      <ChequeBoard currency={currency} />
    </div>
  );
}
