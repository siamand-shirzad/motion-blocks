import type { BlockMeta } from "@/gallery/types";
import { StepperCheckout } from "@/blocks/stepper-checkout";

export const meta: BlockMeta = {
  slug: "stepper-checkout",
  title: "Checkout stepper",
  category: "Steppers & morphing",
  interaction: "Press",
  layout: "wide",
  description: "Cart, shipping, payment, done. The rail fills toward the active stage and each finished stage folds into a summary row you can edit.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "railThickness", label: "Rail", type: "range", min: 2, max: 8, default: 3, unit: "px" },
    { name: "summaries", label: "Summaries", type: "boolean", default: true },
  ],
};

export default function Demo({ bounce, railThickness, summaries }: { bounce: number; railThickness: number; summaries: boolean }) {
  return (
    <div className="flex w-full justify-center">
      <StepperCheckout bounce={bounce} railThickness={railThickness} summaries={summaries} className="w-80" />
    </div>
  );
}
