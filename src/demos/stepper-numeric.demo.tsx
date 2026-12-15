import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { StepperNumeric } from "@/blocks/stepper-numeric";

export const meta: BlockMeta = {
  slug: "stepper-numeric",
  title: "Numeric stepper",
  category: "Steppers & morphing",
  interaction: "Drag",
  description: "Number fields in three shapes: a vertical wheel, a field with a unit, and a compact pill. Drag or flick the number, or hold a button to speed up.",
  controls: [
    { name: "dragDistance", label: "Drag per step", type: "range", min: 6, max: 40, default: 16, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "accelerate", label: "Hold accelerates", type: "boolean", default: true },
  ],
};

export default function Demo({ dragDistance, bounce, accelerate }: { dragDistance: number; bounce: number; accelerate: boolean }) {
  const [guests, setGuests] = useState(4);
  const [minutes, setMinutes] = useState(25);
  const [qty, setQty] = useState(2);
  const shared = { dragDistance, bounce, accelerate };
  return (
    <div className="flex items-center gap-5">
      <StepperNumeric variant="vertical" label="Guests" value={guests} onChange={setGuests} min={1} max={40} {...shared} />
      <div className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">Focus timer</span>
          <StepperNumeric variant="horizontal" label="Focus timer" unit="min" value={minutes} onChange={setMinutes} min={5} max={240} step={5} {...shared} className="w-44" />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">Quantity</span>
          <StepperNumeric variant="pill" label="Quantity" value={qty} onChange={setQty} min={0} max={99} {...shared} />
        </div>
      </div>
    </div>
  );
}
