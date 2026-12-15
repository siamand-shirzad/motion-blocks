import type { BlockMeta } from "@/gallery/types";
import { HoldDelete } from "@/blocks/hold-delete";

export const meta: BlockMeta = {
  slug: "hold-delete",
  title: "Hold to delete",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A destructive button you have to press and hold. A red fill sweeps across as you hold and drains back if you let go early.",
  controls: [
    { name: "duration", label: "Hold time", type: "range", min: 500, max: 3000, step: 100, default: 1500, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 12, unit: "px" },
    { name: "resetAfter", label: "Reset after", type: "range", min: 0, max: 5000, step: 200, default: 2200, unit: "ms" },
  ],
};

export default function Demo({ duration, corner, resetAfter }: { duration: number; corner: number; resetAfter: number }) {
  return (
    <div className="flex w-72 flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card">
      <div>
        <p className="text-sm font-medium">Delete project</p>
        <p className="mt-1 text-xs text-muted-foreground">“Marketing site 2026” and its 48 files will be removed for everyone on the team.</p>
      </div>
      <HoldDelete duration={duration} corner={corner} resetAfter={resetAfter} label="Hold to delete" className="w-full" />
    </div>
  );
}
