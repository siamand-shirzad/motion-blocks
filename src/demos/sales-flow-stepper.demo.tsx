import { useState } from "react";
import { RotateCcw } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { SALES_STEPS, SalesFlowStepper } from "@/blocks/sales-flow-stepper";

export const meta: BlockMeta = {
  slug: "sales-flow-stepper",
  title: "Sales flow stepper",
  category: "App components",
  interaction: "Press",
  description: "The steps of a sale from quote to payment. Press the glowing current step to move the sale on: the check pops in, the track fills and the next step lights up.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "compact", label: "Compact", type: "boolean", default: true },
    { name: "showDetails", label: "Details", type: "boolean", default: true },
  ],
};

export default function Demo({ bounce, compact, showDetails }: { bounce: number; compact: boolean; showDetails: boolean }) {
  const [current, setCurrent] = useState(2);
  const [note, setNote] = useState("Press “Invoice” to issue it");
  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-3">
      <SalesFlowStepper
        current={current}
        bounce={bounce}
        compact={compact}
        showDetails={showDetails}
        onAdvance={(next, step) => {
          setCurrent(next);
          setNote(next >= SALES_STEPS.length ? "Sale complete. Everything is settled." : `${step.label} done · next: ${SALES_STEPS[next].label}`);
        }}
        onOpen={(step) => setNote(`Opening ${step.label.toLowerCase()} ${step.doneDetail ?? ""}`)}
      />
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span aria-live="polite">{note}</span>
        <button type="button" aria-label="Start over" onClick={() => { setCurrent(0); setNote("Press “Products” to begin"); }} className="grid size-8 place-items-center rounded-lg hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <RotateCcw className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
