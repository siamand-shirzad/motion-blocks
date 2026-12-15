import { useState } from "react";
import { Moon, Sun } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { SleepDial, type SleepSchedule } from "@/blocks/sleep";

export const meta: BlockMeta = {
  slug: "sleep",
  title: "Sleep schedule",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A 24-hour dial with bedtime and wake-up handles. Drag either one, or grab the arc to shift the whole night; the middle shows how long you'll sleep.",
  controls: [
    { name: "step", label: "Snap", type: "range", min: 5, max: 60, step: 5, default: 15, unit: "min" },
    { name: "goal", label: "Goal", type: "range", min: 5, max: 10, step: 0.5, default: 8, unit: "h" },
    { name: "thickness", label: "Ring", type: "range", min: 22, max: 40, default: 30, unit: "px" },
  ],
};

const clock = (m: number) => {
  const h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export default function Demo({ step, goal, thickness }: { step: number; goal: number; thickness: number }) {
  const [night, setNight] = useState<SleepSchedule>({ bedtime: 23 * 60 + 15, wake: 6 * 60 + 45 });
  return (
    <div className="flex flex-col items-center gap-3">
      <SleepDial value={night} onChange={setNight} step={step} goal={goal} thickness={thickness} size={184} />
      <div dir="ltr" className="flex gap-5 text-xs text-muted-foreground tabular-nums">
        <span className="flex items-center gap-1.5">
          <Moon className="size-3.5" /> {clock(night.bedtime)}
        </span>
        <span className="flex items-center gap-1.5">
          <Sun className="size-3.5" /> {clock(night.wake)}
        </span>
      </div>
    </div>
  );
}
