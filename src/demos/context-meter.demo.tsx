import type { BlockMeta } from "@/gallery/types";
import { ContextMeter } from "@/blocks/context-meter";

export const meta: BlockMeta = {
  slug: "context-meter",
  title: "Context meter",
  category: "Feedback & status",
  interaction: "Hover",
  description: "A tiny ring showing how full an AI chat's context window is. Hover it for a breakdown of what is using the tokens.",
  controls: [
    { name: "fill", label: "Conversation", type: "range", min: 0, max: 120, default: 62, unit: "k" },
    { name: "size", label: "Ring size", type: "range", min: 16, max: 32, default: 22, unit: "px" },
    { name: "warnAt", label: "Warn at", type: "range", min: 50, max: 95, default: 75, unit: "%" },
    { name: "showLabel", label: "Show label", type: "boolean", default: true },
  ],
};

export default function Demo({ fill, size, warnAt, showLabel }: { fill: number; size: number; warnAt: number; showLabel: boolean }) {
  const segments = [
    { label: "System prompt", tokens: 3_200 },
    { label: "Tools", tokens: 11_800 },
    { label: "Attached files", tokens: 46_500 },
    { label: "Conversation", tokens: fill * 1000 },
  ];
  return (
    <div className="flex w-72 flex-col gap-2 pt-44">
      <div className="flex items-center justify-between rounded-xl border bg-card py-1 ps-3.5 pe-1 shadow-card">
        <span className="text-sm text-muted-foreground">Ask a follow-up…</span>
        <ContextMeter segments={segments} size={size} warnAt={warnAt / 100} showLabel={showLabel} />
      </div>
    </div>
  );
}
