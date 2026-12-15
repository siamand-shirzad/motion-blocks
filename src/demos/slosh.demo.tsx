import { useState } from "react";
import { Minus, Plus } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Slosh } from "@/blocks/slosh";

export const meta: BlockMeta = {
  slug: "slosh",
  title: "Slosh",
  category: "Inputs & controls",
  interaction: "Slide",
  description: "A glass you fill by sliding up and down it. The surface tips with the speed of the change and sloshes before it settles; good for intake trackers and levels.",
  controls: [
    { name: "slosh", label: "Slosh", type: "range", min: 0, max: 100, default: 60 },
    { name: "wobble", label: "Wobble", type: "range", min: 0, max: 100, default: 60 },
    { name: "glass", label: "Glass size", type: "range", min: 100, max: 500, step: 50, default: 250, unit: "ml" },
  ],
};

const GOAL = 2500;
const litres = (ml: number) => `${(ml / 1000).toFixed(2)} L`;

export default function Demo({ slosh, wobble, glass }: { slosh: number; wobble: number; glass: number }) {
  const [ml, setMl] = useState(1250);
  const button = "flex size-10 items-center justify-center rounded-full border bg-card shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40";
  return (
    <div className="flex items-center gap-6">
      <Slosh value={ml} onChange={setMl} min={0} max={GOAL} step={50} slosh={slosh} wobble={wobble} label="Water today" format={(n) => `${litres(n)} of ${litres(GOAL)}`} />
      <div className="flex flex-col gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Water today</p>
          <p dir="ltr" className="text-2xl font-semibold tabular-nums">{litres(ml)}</p>
          <p className="text-xs text-muted-foreground">Goal {litres(GOAL)}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-label="Pour out a glass" className={button} disabled={ml <= 0} onClick={() => setMl((v) => Math.max(0, v - glass))}>
            <Minus className="size-4" />
          </button>
          <button type="button" aria-label="Add a glass" className={button} disabled={ml >= GOAL} onClick={() => setMl((v) => Math.min(GOAL, v + glass))}>
            <Plus className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
