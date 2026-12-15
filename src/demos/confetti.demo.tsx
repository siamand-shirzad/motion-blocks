import type { BlockMeta } from "@/gallery/types";
import { ConfettiButton } from "@/blocks/confetti";

export const meta: BlockMeta = {
  slug: "confetti",
  title: "Confetti",
  category: "Feedback & status",
  interaction: "Press",
  description: "A button that fires a burst of tumbling paper confetti in your theme colours. Save it for the moments worth celebrating.",
  controls: [
    { name: "count", label: "Pieces", type: "range", min: 20, max: 220, step: 10, default: 90 },
    { name: "spread", label: "Spread", type: "range", min: 20, max: 160, default: 70, unit: "°" },
    { name: "power", label: "Power", type: "range", min: 1, max: 10, default: 6 },
    { name: "gravity", label: "Gravity", type: "range", min: 1, max: 10, default: 5 },
  ],
};

export default function Demo({ count, spread, power, gravity }: { count: number; spread: number; power: number; gravity: number }) {
  return (
    <div className="flex flex-col items-center gap-4 pt-16">
      <div className="text-center">
        <p className="text-sm font-medium">Your site is ready</p>
        <p className="text-xs text-muted-foreground">fable.studio is live on 3 regions</p>
      </div>
      <ConfettiButton count={count} spread={spread} power={power} gravity={gravity} doneLabel="Launched!">
        Launch site
      </ConfettiButton>
    </div>
  );
}
