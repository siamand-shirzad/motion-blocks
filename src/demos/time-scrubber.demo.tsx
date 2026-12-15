import type { BlockMeta } from "@/gallery/types";
import { TimeScrubber } from "@/blocks/time-scrubber";

export const meta: BlockMeta = {
  slug: "time-scrubber",
  title: "Time scrubber",
  category: "Inputs & controls",
  interaction: "Slide",
  description: "A time-of-day picker: slide or flick a ruler under a fixed needle and it glides, then settles on the nearest step.",
  controls: [
    { name: "snap", label: "Snap", type: "select", options: ["1", "5", "15", "30"], default: "5" },
    { name: "spacing", label: "Tick spacing", type: "range", min: 6, max: 24, default: 12, unit: "px" },
    { name: "momentum", label: "Momentum", type: "range", min: 0, max: 100, default: 55 },
  ],
};

export default function Demo({ snap, spacing, momentum }: { snap: string; spacing: number; momentum: number }) {
  return <TimeScrubber label="Remind me at" snap={Number(snap)} spacing={spacing} momentum={momentum} />;
}
