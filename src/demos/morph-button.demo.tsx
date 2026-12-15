import type { BlockMeta } from "@/gallery/types";
import { MorphButton } from "@/blocks/morph-button";

export const meta: BlockMeta = {
  slug: "morph-button",
  title: "Morph button",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A button that stretches into an inline email form, shrinks its submit into a spinner, then settles into a success pill and folds back.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "corner", label: "Corner", type: "range", min: 6, max: 28, default: 22, unit: "px" },
    { name: "resetAfter", label: "Reset after", type: "range", min: 0, max: 6, step: 0.5, default: 2.5, unit: "s" },
  ],
};

export default function Demo({ bounce, corner, resetAfter }: { bounce: number; corner: number; resetAfter: number }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="text-sm font-semibold">Relay for teams is coming</p>
      <p className="mb-2 text-xs text-muted-foreground">Early access opens in March.</p>
      <MorphButton bounce={bounce} corner={corner} resetAfter={resetAfter} />
    </div>
  );
}
