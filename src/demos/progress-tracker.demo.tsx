import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { ProgressTracker } from "@/blocks/progress-tracker";

export const meta: BlockMeta = {
  slug: "progress-tracker",
  title: "Progress tracker",
  category: "Navigation & layout",
  interaction: "Press",
  description: "Steps joined by a rail that fills on a spring as you advance. Use it for order status, checkouts and onboarding.",
  controls: [
    { name: "orientation", label: "Orientation", type: "select", options: ["horizontal", "vertical"], default: "horizontal" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 200, default: 90, unit: "ms" },
  ],
};

const STEPS = [
  { label: "Ordered", detail: "Mon, 9:41" },
  { label: "Packed", detail: "Mon, 15:20" },
  { label: "Shipped", detail: "Tue, 08:05" },
  { label: "Delivered", detail: "Expected Wed" },
];

export default function Demo({ orientation, bounce, stagger }: { orientation: "horizontal" | "vertical"; bounce: number; stagger: number }) {
  const [step, setStep] = useState(1);
  const vertical = orientation === "vertical";
  const button =
    "h-10 rounded-lg px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40";
  return (
    <div className={vertical ? "flex items-center gap-8" : "flex w-80 flex-col items-stretch gap-14 px-6"}>
      <ProgressTracker steps={STEPS} current={step} onChange={setStep} orientation={orientation} bounce={bounce} stagger={stagger} />
      <div className={vertical ? "flex flex-col gap-2" : "flex justify-between"}>
        <button type="button" className={`${button} border bg-card hover:bg-muted`} disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          Back
        </button>
        <button
          type="button"
          className={`${button} bg-primary text-primary-foreground hover:bg-primary/90`}
          onClick={() => setStep((s) => (s >= STEPS.length - 1 ? 0 : s + 1))}
        >
          {step >= STEPS.length - 1 ? "Start over" : "Continue"}
        </button>
      </div>
    </div>
  );
}
