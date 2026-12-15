import { useState } from "react";
import { LayoutGrid, List } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { GlassSegmented } from "@/blocks/glass-segmented";

export const meta: BlockMeta = {
  slug: "glass-segmented",
  title: "Glass segmented control",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "An iOS 26 segmented picker whose selection lozenge stretches like liquid as it travels. Tap a segment, or grab the lozenge and flick it.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 100, default: 60 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "blur", label: "Blur", type: "range", min: 0, max: 24, default: 14, unit: "px" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
  ],
};

const STEPS: Record<string, { total: string; bars: number[] }> = {
  day: { total: "8,412 steps", bars: [20, 35, 60, 45, 80, 30, 55] },
  week: { total: "61,930 steps", bars: [70, 55, 85, 60, 40, 90, 75] },
  month: { total: "248,105 steps", bars: [50, 65, 45, 80, 70, 60, 85] },
  year: { total: "2.9M steps", bars: [60, 70, 75, 65, 85, 80, 90] },
};

/** A bright activity-ring style backdrop: bars and blobs the glass can bend. */
function Backdrop({ bars }: { bars: number[] }) {
  return (
    <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(160deg, var(--chart-1), var(--chart-4) 60%, var(--chart-5))" }}>
      <div className="absolute -start-12 -top-12 size-48 rounded-full opacity-80" style={{ background: "radial-gradient(circle, var(--chart-2), transparent 65%)" }} />
      <div dir="ltr" className="absolute inset-x-6 bottom-5 flex h-24 items-end gap-2">
        {bars.map((h, i) => (
          <div key={i} className="flex-1 rounded-t-md transition-[height] duration-500 motion-reduce:transition-none" style={{ height: `${h}%`, background: "linear-gradient(var(--chart-3), var(--chart-5))" }} />
        ))}
      </div>
    </div>
  );
}

export default function Demo({ stretch, bounce, blur, refraction }: { stretch: number; bounce: number; blur: number; refraction: number }) {
  const [range, setRange] = useState("week");
  const [layout, setLayout] = useState("grid");
  const data = STEPS[range];
  const tuning = { stretch, bounce, blur, refraction };
  return (
    <div className="relative isolate flex h-60 w-80 max-w-full flex-col items-center gap-3 overflow-hidden rounded-3xl pt-5">
      <Backdrop bars={data.bars} />
      <GlassSegmented label="Activity range" value={range} onValueChange={setRange} {...tuning} />
      <p className="relative text-sm font-semibold text-primary-foreground drop-shadow-sm" aria-live="polite">{data.total}</p>
      <GlassSegmented
        label="Layout"
        value={layout}
        onValueChange={setLayout}
        options={[
          { value: "grid", label: "Grid", icon: <LayoutGrid /> },
          { value: "list", label: "List", icon: <List /> },
        ]}
        {...tuning}
      />
    </div>
  );
}
