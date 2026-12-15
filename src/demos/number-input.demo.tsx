import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { NumberInput } from "@/blocks/number-input";

export const meta: BlockMeta = {
  slug: "number-input",
  title: "Number input",
  category: "App components",
  interaction: "Type",
  description: "A money or quantity field that groups thousands as you type and keeps the caret in place. Invalid input shakes with a reason; steppers and arrow keys nudge the value.",
  controls: [
    { name: "steppers", label: "Steppers", type: "boolean", default: true },
    { name: "hint", label: "Words hint", type: "boolean", default: true },
    { name: "decimals", label: "Decimals", type: "boolean", default: false },
    { name: "unit", label: "Unit", type: "text", default: "USD" },
  ],
};

export default function Demo({ steppers, hint, decimals, unit }: { steppers: boolean; hint: boolean; decimals: boolean; unit: string }) {
  const [price, setPrice] = useState<number | null>(2450000);
  const [qty, setQty] = useState<number | null>(36.5);
  return (
    <div className="flex flex-col items-center gap-2">
      <NumberInput label="Unit price" value={price} onValueChange={setPrice} unit={unit} step={decimals ? 0.5 : 1000} decimals={decimals} steppers={steppers} hint={hint} min={0} />
      <NumberInput label="Quantity" value={qty} onValueChange={setQty} unit="m²" decimals step={0.5} steppers={steppers} hint={hint} min={0} max={500} />
    </div>
  );
}
