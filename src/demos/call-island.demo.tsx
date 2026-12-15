import { useState } from "react";
import { RotateCcw } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { CallIsland } from "@/blocks/call-island";

export const meta: BlockMeta = {
  slug: "call-island",
  title: "Call island",
  category: "Feedback & status",
  interaction: "Press",
  description: "An incoming call in a pill: press it to open Decline and Accept, take the call for a running timer with mute and speaker, then end it.",
  controls: [
    { name: "autoExpand", label: "Open on ring", type: "boolean", default: false },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "corner", label: "Open corner", type: "range", min: 16, max: 48, default: 38, unit: "px" },
  ],
};

export default function Demo({ autoExpand, bounce, corner }: { autoExpand: boolean; bounce: number; corner: number }) {
  const [call, setCall] = useState(0);
  const [ended, setEnded] = useState(false);
  return (
    <div className="flex h-48 w-full max-w-sm flex-col items-center">
      <CallIsland key={`${call}-${autoExpand}`} autoExpand={autoExpand} bounce={bounce} corner={corner} onEnd={() => setEnded(true)} />
      <div className="mt-auto flex h-10 items-center">
        {ended ? (
          <button
            type="button"
            onClick={() => {
              setEnded(false);
              setCall((c) => c + 1);
            }}
            className="flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-xs font-medium shadow-card hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <RotateCcw className="size-3.5" />
            Ring again
          </button>
        ) : (
          <p className="text-xs text-muted-foreground">Press the island</p>
        )}
      </div>
    </div>
  );
}
