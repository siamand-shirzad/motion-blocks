import type { BlockMeta } from "@/gallery/types";
import { DynamicIsland, type IslandActivity } from "@/blocks/dynamic-island";

export const meta: BlockMeta = {
  slug: "dynamic-island",
  title: "Dynamic island",
  category: "Feedback & status",
  interaction: "Press",
  description: "A pill at the top of the screen that hosts a live activity. Press it to swell into a card with details and controls; press again to tuck it away.",
  controls: [
    { name: "activity", label: "Activity", type: "select", options: ["timer", "ride", "recording"], default: "timer" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "corner", label: "Open corner", type: "range", min: 16, max: 48, default: 36, unit: "px" },
  ],
};

export default function Demo({ activity, bounce, corner }: { activity: IslandActivity; bounce: number; corner: number }) {
  return (
    <div className="flex h-44 w-full max-w-sm flex-col items-center">
      <DynamicIsland key={activity} activity={activity} bounce={bounce} corner={corner} />
      <p className="mt-auto text-xs text-muted-foreground">Press the island</p>
    </div>
  );
}
