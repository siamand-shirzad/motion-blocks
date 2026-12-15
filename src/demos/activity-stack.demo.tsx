import type { BlockMeta } from "@/gallery/types";
import { ActivityStack } from "@/blocks/activity-stack";

export const meta: BlockMeta = {
  slug: "activity-stack",
  title: "Activity stack",
  category: "Feedback & status",
  interaction: "Swipe",
  description: "Notifications that rest as a pile and fan out into a list when tapped. Swipe any one sideways to dismiss it, or use its dismiss button or the Delete key.",
  controls: [
    { name: "peek", label: "Peek", type: "range", min: 4, max: 20, default: 10, unit: "px" },
    { name: "threshold", label: "Swipe threshold", type: "range", min: 40, max: 180, default: 100, unit: "px" },
    { name: "defaultExpanded", label: "Start expanded", type: "boolean", default: false },
  ],
};

export default function Demo({ peek, threshold, defaultExpanded }: { peek: number; threshold: number; defaultExpanded: boolean }) {
  // Remount when the start state changes so the control is visible right away.
  return <ActivityStack key={String(defaultExpanded)} peek={peek} threshold={threshold} defaultExpanded={defaultExpanded} label="Activity" />;
}
