import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { StatusPicker } from "@/blocks/status-picker";

export const meta: BlockMeta = {
  slug: "status-picker",
  title: "Status picker",
  category: "Inputs & controls",
  interaction: "Press",
  description: "An issue-status badge: pick a new status and the progress ring fills to the new stage while the label rolls and the pill resizes. Keys 1–6 pick while open.",
  controls: [
    { name: "variant", label: "Style", type: "select", options: ["soft", "outline"], default: "soft" },
    { name: "compact", label: "Ring only", type: "boolean", default: false },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

export default function Demo({ variant, compact, bounce }: { variant: string; compact: boolean; bounce: number }) {
  const [status, setStatus] = useState("progress");
  return (
    <div className="flex min-h-[15rem] w-72 flex-col gap-3 self-start">
      <div className="flex items-start justify-between gap-3 rounded-2xl border bg-card p-3.5 shadow-card">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">ENG-142</span>
          <span className="text-sm font-medium">Fix flicker on the checkout total</span>
        </div>
      </div>
      <StatusPicker value={status} onChange={setStatus} variant={variant as "soft" | "outline"} compact={compact} bounce={bounce} />
    </div>
  );
}
