import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { StepperOnboarding } from "@/blocks/stepper-onboarding";

export const meta: BlockMeta = {
  slug: "stepper-onboarding",
  title: "Onboarding stepper",
  category: "Steppers & morphing",
  interaction: "Swipe",
  description: "Swipeable intro slides whose pagination dots stretch and shrink in step with your drag. The Next button morphs into Get started on the last slide.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "parallax", label: "Parallax", type: "range", min: 0, max: 100, default: 50 },
    { name: "pillWidth", label: "Pill width", type: "range", min: 12, max: 40, default: 24, unit: "px" },
  ],
};

export default function Demo({ bounce, parallax, pillWidth }: { bounce: number; parallax: number; pillWidth: number }) {
  // Remount on finish so the tour can be replayed.
  const [run, setRun] = useState(0);
  return <StepperOnboarding key={run} bounce={bounce} parallax={parallax} pillWidth={pillWidth} onFinish={() => setRun((r) => r + 1)} />;
}
