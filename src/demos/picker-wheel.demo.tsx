import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { PickerWheel, type PickerWheelValue } from "@/blocks/picker-wheel";

export const meta: BlockMeta = {
  slug: "picker-wheel",
  title: "Picker wheel",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "An iOS-style time picker: drag and flick each drum, it coasts and springs onto a row. Wheel, tap and arrow keys work too.",
  controls: [
    { name: "curve", label: "Curve", type: "range", min: 0, max: 30, default: 22, unit: "°" },
    { name: "itemHeight", label: "Row height", type: "range", min: 28, max: 48, default: 36, unit: "px" },
    { name: "minuteStep", label: "Minute step", type: "select", options: ["1", "5", "15"], default: "5" },
  ],
};

export default function Demo({ curve, itemHeight, minuteStep }: { curve: number; itemHeight: number; minuteStep: string }) {
  const [time, setTime] = useState<PickerWheelValue>({ hour: 7, minute: 30, pm: false });
  const rows = itemHeight > 40 ? 3 : 5;
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs text-muted-foreground">
        Wake-up alarm · <span className="font-medium text-foreground tabular-nums">{time.hour}:{String(time.minute).padStart(2, "0")} {time.pm ? "PM" : "AM"}</span>
      </p>
      <PickerWheel value={time} onChange={setTime} curve={curve} itemHeight={itemHeight} visibleRows={rows} minuteStep={Number(minuteStep)} />
    </div>
  );
}
