import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { AccessRequest } from "@/blocks/access-request";

export const meta: BlockMeta = {
  slug: "access-request",
  title: "Access request",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "A locked-file card that walks through requesting access: sending, waiting on the owner, then a padlock that springs open when it is approved.",
  controls: [
    { name: "autoApprove", label: "Approve after", type: "range", min: 0, max: 6000, step: 200, default: 2600, unit: "ms" },
    { name: "owner", label: "Owner", type: "text", default: "Dana Whitfield" },
    { name: "corner", label: "Corner", type: "range", min: 4, max: 28, default: 18, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ autoApprove, owner, corner, bounce }: { autoApprove: number; owner: string; corner: number; bounce: number }) {
  const [round, setRound] = useState(0);
  return (
    <div className="flex flex-col items-center gap-2">
      <AccessRequest key={round} owner={owner || "Dana Whitfield"} autoApprove={autoApprove} corner={corner} bounce={bounce} onOpen={() => setRound((r) => r + 1)} />
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        {autoApprove ? "The owner approves on their own in this demo." : "Auto-approve is off: the request waits."}
        <button type="button" onClick={() => setRound((r) => r + 1)} className="h-10 rounded-md px-1.5 font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Start over
        </button>
      </p>
    </div>
  );
}
