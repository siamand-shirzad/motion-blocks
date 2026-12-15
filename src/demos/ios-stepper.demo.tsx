import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { IosStepper } from "@/blocks/ios-stepper";

export const meta: BlockMeta = {
  slug: "ios-stepper",
  title: "iOS stepper",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The iOS 26 − | + capsule in Liquid Glass. A liquid highlight flows to the half you press, stretching as it goes; the number rolls, holding repeats faster, and the limits give a rubber bonk.",
  controls: [
    { name: "stretch", label: "Liquid stretch", type: "range", min: 0, max: 100, default: 60 },
    { name: "squeeze", label: "Press squeeze", type: "range", min: 0, max: 12, default: 5, unit: "%" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 40, default: 10, unit: "px" },
  ],
};

export default function Demo({ stretch, squeeze, refraction }: { stretch: number; squeeze: number; refraction: number }) {
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [nights, setNights] = useState(3);
  const rows = [
    { label: "Adults", hint: "Ages 13 or above", value: adults, set: setAdults, min: 1, max: 8 },
    { label: "Children", hint: "Ages 2 to 12", value: children, set: setChildren, min: 0, max: 6 },
    { label: "Nights", hint: "Jun 18 – Jun 21", value: nights, set: setNights, min: 1, max: 14 },
  ];
  return (
    <div className="w-[19rem] rounded-[1.75rem] bg-[radial-gradient(circle_at_0%_0%,var(--chart-2),transparent_55%),radial-gradient(circle_at_100%_100%,var(--chart-4),transparent_55%),var(--accent)] p-2 shadow-raised">
      <div className="divide-y divide-[color-mix(in_oklab,var(--foreground)_8%,transparent)] rounded-[1.4rem] bg-[color-mix(in_oklab,var(--card)_55%,transparent)] px-4 backdrop-blur-xl">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{r.label}</p>
              <p className="truncate text-xs text-muted-foreground">{r.hint}</p>
            </div>
            <IosStepper label={r.label} value={r.value} onChange={r.set} min={r.min} max={r.max} stretch={stretch} squeeze={squeeze} refraction={refraction} />
          </div>
        ))}
      </div>
    </div>
  );
}
