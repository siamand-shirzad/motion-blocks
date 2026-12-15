import type { BlockMeta } from "@/gallery/types";
import { ScreenOnboardingChecklist } from "@/blocks/screen-onboarding-checklist";

export const meta: BlockMeta = {
  slug: "screen-onboarding-checklist",
  title: "Onboarding checklist",
  category: "App screens",
  interaction: "Press",
  layout: "screen",
  description: "A dashboard that loads from skeletons, with a collapsible Get started checklist, progress ring and SVG confetti when the last task is checked off.",
  controls: [
    { name: "initialDone", label: "Tasks done at start", type: "range", min: 0, max: 4, default: 2 },
    { name: "loadingMs", label: "Skeleton time", type: "range", min: 0, max: 3000, step: 100, default: 900, unit: "ms" },
  ],
};

export default function Demo({ initialDone, loadingMs }: { initialDone: number; loadingMs: number }) {
  return <ScreenOnboardingChecklist key={initialDone} initialDone={initialDone} loadingMs={loadingMs} />;
}
