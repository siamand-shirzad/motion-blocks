import type { BlockMeta } from "@/gallery/types";
import { WorldClock } from "@/blocks/world-clock";

export const meta: BlockMeta = {
  slug: "world-clock",
  title: "World clock",
  category: "Data & charts",
  interaction: "Drag",
  description: "A time-zone planner: drag across the cities to slide time and every clock, day/night strip and day label follows. Press the chip to snap back to now.",
  controls: [
    { name: "step", label: "Step", type: "select", options: ["15", "30", "60"], default: "15" },
    { name: "hour24", label: "24-hour", type: "boolean", default: false },
    { name: "sensitivity", label: "Drag per step", type: "range", min: 6, max: 30, default: 14, unit: "px" },
  ],
};

export default function Demo({ step, hour24, sensitivity }: { step: string; hour24: boolean; sensitivity: number }) {
  return <WorldClock step={Number(step)} hour24={hour24} sensitivity={sensitivity} />;
}
