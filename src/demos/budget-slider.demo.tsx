import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { BudgetSlider } from "@/blocks/budget-slider";

export const meta: BlockMeta = {
  slug: "budget-slider",
  title: "Budget slider",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "Set an amount against a limit: the figure counts up on a spring, the fill turns from green to amber to red past two thresholds, and a status line explains each zone.",
  controls: [
    { name: "warnAt", label: "Warning at", type: "range", min: 30, max: 80, default: 60, unit: "%" },
    { name: "dangerAt", label: "Over at", type: "range", min: 70, max: 100, default: 85, unit: "%" },
    { name: "step", label: "Step", type: "range", min: 5, max: 100, step: 5, default: 25, unit: "$" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ warnAt, dangerAt, step, bounce }: { warnAt: number; dangerAt: number; step: number; bounce: number }) {
  const [amount, setAmount] = useState(850);
  return (
    <div className="flex w-full max-w-xs flex-col gap-1">
      <p className="text-xs text-muted-foreground">Monthly dining out · March</p>
      <BudgetSlider value={amount} onChange={setAmount} limit={2000} step={step} warnAt={warnAt} dangerAt={Math.max(dangerAt, warnAt + 5)} bounce={bounce} label="Dining budget" />
    </div>
  );
}
