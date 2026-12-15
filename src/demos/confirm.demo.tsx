import type { BlockMeta } from "@/gallery/types";
import { Confirm } from "@/blocks/confirm";

export const meta: BlockMeta = {
  slug: "confirm",
  title: "Confirm",
  category: "Feedback & status",
  interaction: "Press",
  description: "A destructive button that asks first: either it stretches into an inline confirm bar that folds back on its own, or you press and hold while a fill sweeps across.",
  controls: [
    { name: "mode", label: "Mode", type: "select", options: ["inline", "hold"], default: "inline" },
    { name: "holdDuration", label: "Hold time", type: "range", min: 400, max: 3000, step: 100, default: 1200, unit: "ms" },
    { name: "timeout", label: "Auto-cancel", type: "range", min: 1500, max: 8000, step: 500, default: 4000, unit: "ms" },
  ],
};

export default function Demo({ mode, holdDuration, timeout }: { mode: string; holdDuration: number; timeout: number }) {
  return (
    <div className="flex w-full max-w-80 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">Danger zone</span>
        <span className="text-xs text-muted-foreground">Deleting “Atlas” removes its 48 documents for everyone.</span>
      </div>
      <Confirm
        key={mode}
        mode={mode as "inline" | "hold"}
        label="Delete project"
        question="Delete Atlas?"
        doneLabel="Atlas deleted"
        holdDuration={holdDuration}
        timeout={timeout}
      />
    </div>
  );
}
