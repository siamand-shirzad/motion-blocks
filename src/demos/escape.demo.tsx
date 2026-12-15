import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { EscapeButton } from "@/blocks/escape";

export const meta: BlockMeta = {
  slug: "escape",
  title: "Escape",
  category: "Inputs & controls",
  interaction: "Hover",
  description: "A playful button that dodges the mouse, hopping across its area when cornered, until it runs out of patience. Keyboard and touch can always press it.",
  controls: [
    { name: "reach", label: "Reach", type: "range", min: 10, max: 90, default: 40, unit: "px" },
    { name: "patience", label: "Patience", type: "range", min: 1, max: 12, default: 5 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ reach, patience, bounce }: { reach: number; patience: number; bounce: number }) {
  const [round, setRound] = useState(0);
  const [caught, setCaught] = useState(false);
  return (
    <div className="flex w-80 max-w-full flex-col items-center gap-1 rounded-2xl border bg-card p-4 shadow-card">
      <p className="text-sm font-medium">Leave without saving?</p>
      <p className="text-xs text-muted-foreground">{caught ? "Fine. Your 14 unsaved edits are gone." : "You have 14 unsaved edits in “Launch plan”."}</p>
      <EscapeButton
        key={round}
        reach={reach}
        patience={patience}
        bounce={bounce}
        className="min-h-36"
        onClick={() => setCaught(true)}
        beside={
          <button
            type="button"
            onClick={() => {
              setCaught(false);
              setRound((r) => r + 1);
            }}
            className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Keep editing
          </button>
        }
      >
        Discard
      </EscapeButton>
    </div>
  );
}
