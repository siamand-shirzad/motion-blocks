import { useEffect, useState } from "react";
import { FileText } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Progress } from "@/blocks/progress";

export const meta: BlockMeta = {
  slug: "progress",
  title: "Progress",
  category: "Feedback & status",
  interaction: "Hover",
  description: "A slim progress bar that springs to its value. Hover or focus it and the track swells to show the exact percentage and time left.",
  controls: [
    { name: "thickness", label: "Thickness", type: "range", min: 2, max: 12, default: 6, unit: "px" },
    { name: "expandOnHover", label: "Expand on hover", type: "boolean", default: true },
    { name: "shimmer", label: "Shimmer", type: "boolean", default: true },
  ],
};

const TOTAL_MB = 48.6;

export default function Demo({ thickness, expandOnHover, shimmer }: { thickness: number; expandOnHover: boolean; shimmer: boolean }) {
  const [value, setValue] = useState(18);

  // A pretend upload that moves in uneven chunks, pauses at 100% and starts again.
  useEffect(() => {
    const id = window.setInterval(() => {
      setValue((v) => (v >= 100 ? 0 : Math.min(100, v + 3 + Math.random() * 9)));
    }, 700);
    return () => window.clearInterval(id);
  }, []);

  const left = Math.max(0, Math.round(((100 - value) / 100) * 14));
  return (
    <div className="w-72 rounded-xl border bg-card p-4 shadow-card">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">Quarterly-report.pdf</p>
          <p dir="ltr" className="text-start text-xs tabular-nums text-muted-foreground">
            {((value / 100) * TOTAL_MB).toFixed(1)} of {TOTAL_MB} MB
          </p>
        </div>
      </div>
      <Progress
        className="mt-1"
        value={value}
        label="Uploading Quarterly-report.pdf"
        hint={value >= 100 ? "Done" : `${left}s left`}
        thickness={thickness}
        expandOnHover={expandOnHover}
        shimmer={shimmer}
      />
    </div>
  );
}
