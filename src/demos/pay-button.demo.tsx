import type { BlockMeta } from "@/gallery/types";
import { PayButton } from "@/blocks/pay-button";

export const meta: BlockMeta = {
  slug: "pay-button",
  title: "Pay button",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A checkout button that draws into a spinner while the charge processes, then blooms into a ticked “Paid” or shakes on a decline.",
  controls: [
    { name: "outcome", label: "Outcome", type: "select", options: ["success", "declined"], default: "success" },
    { name: "processing", label: "Processing", type: "range", min: 400, max: 4000, step: 100, default: 1600, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 14, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ outcome, processing, corner, bounce }: { outcome: "success" | "declined"; processing: number; corner: number; bounce: number }) {
  return (
    <div className="flex w-72 flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card">
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Pro plan · monthly</dt><dd className="tabular-nums">$45.00</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd className="tabular-nums">$4.00</dd></div>
        <div className="flex justify-between border-t pt-1.5 font-medium"><dt>Total</dt><dd className="tabular-nums">$49.00</dd></div>
      </dl>
      <div className="flex justify-center">
        <PayButton amount="$49.00" outcome={outcome} processing={processing} corner={corner} bounce={bounce} />
      </div>
    </div>
  );
}
