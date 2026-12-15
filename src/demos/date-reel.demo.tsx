import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { DateReel } from "@/blocks/date-reel";

export const meta: BlockMeta = {
  slug: "date-reel",
  title: "Date reel",
  category: "Inputs & controls",
  interaction: "Swipe",
  description: "A strip of days you swipe like film: it coasts, then springs one day into the lens. The month rolls as you cross it and a Today chip brings you back.",
  controls: [
    { name: "itemWidth", label: "Day width", type: "range", min: 44, max: 68, default: 52, unit: "px" },
    { name: "magnify", label: "Lens zoom", type: "range", min: 0, max: 30, default: 14, unit: "%" },
    { name: "showDots", label: "Busy dots", type: "boolean", default: true },
  ],
};

const agenda = ["No plans yet", "1 thing planned", "2 things planned", "3 things planned"];

export default function Demo({ itemWidth, magnify, showDots }: { itemWidth: number; magnify: number; showDots: boolean }) {
  const [date, setDate] = useState(() => new Date());
  const busy = (d: Date) => (showDots ? ((d.getDate() * 5) % 4) : 0);
  return (
    <div className="flex w-full max-w-80 flex-col items-center gap-2">
      <DateReel value={date} onChange={setDate} itemWidth={itemWidth} magnify={magnify} busyness={busy} />
      <p className="text-xs text-muted-foreground">
        {date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} · {agenda[busy(date)]}
      </p>
    </div>
  );
}
