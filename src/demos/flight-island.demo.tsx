import type { BlockMeta } from "@/gallery/types";
import { FlightIsland } from "@/blocks/flight-island";

export const meta: BlockMeta = {
  slug: "flight-island",
  title: "Flight island",
  category: "Feedback & status",
  interaction: "Press",
  description: "A live activity for a flight. The compact pill shows time left; press it to open a boarding-pass card where the plane glides along its route.",
  controls: [
    { name: "progress", label: "Progress", type: "range", min: 0, max: 100, default: 58, unit: "%" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "corner", label: "Open corner", type: "range", min: 16, max: 48, default: 34, unit: "px" },
  ],
};

export default function Demo({ progress, bounce, corner }: { progress: number; bounce: number; corner: number }) {
  return (
    <div className="flex h-48 w-full max-w-sm flex-col items-center">
      <FlightIsland progress={progress} bounce={bounce} corner={corner} />
      <p className="mt-auto text-xs text-muted-foreground">Press the island</p>
    </div>
  );
}
