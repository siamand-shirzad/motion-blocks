import { useState } from "react";
import { Minus, Plus, Shuffle } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { MorphNumber, type MorphNumberFormat } from "@/blocks/morph-number";

export const meta: BlockMeta = {
  slug: "morph-number",
  title: "Morph number",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A formatted number that changes digit by digit: unchanged digits stay still, changed ones roll in the direction of travel, and new places slide in.",
  controls: [
    { name: "format", label: "Format", type: "select", options: ["currency", "decimal", "percent", "compact"], default: "currency" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 100, default: 30, unit: "ms" },
  ],
};

const SCALE: Record<MorphNumberFormat, { start: number; step: number; spread: number }> = {
  currency: { start: 12480.5, step: 249.99, spread: 40000 },
  decimal: { start: 1284, step: 37, spread: 20000 },
  percent: { start: 0.428, step: 0.013, spread: 1 },
  compact: { start: 48200, step: 12900, spread: 4000000 },
};

export default function Demo({ format, bounce, stagger }: { format: MorphNumberFormat; bounce: number; stagger: number }) {
  const s = SCALE[format];
  const [values, setValues] = useState<Record<string, number>>({});
  const value = values[format] ?? s.start;
  const set = (v: number) => setValues((all) => ({ ...all, [format]: Math.max(0, Math.round(v * 1000) / 1000) }));
  const btn = "flex size-10 items-center justify-center rounded-xl border bg-card text-foreground shadow-card transition-colors hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-col items-center">
        <span className="text-xs text-muted-foreground">{format === "percent" ? "Conversion rate" : format === "compact" ? "Monthly views" : format === "decimal" ? "Active users" : "Revenue this week"}</span>
        <MorphNumber value={value} format={format} bounce={bounce} stagger={stagger} className="text-4xl font-semibold tracking-tight" />
      </div>
      <div className="flex gap-2">
        <button type="button" aria-label="Decrease" className={btn} onClick={() => set(value - s.step)}>
          <Minus className="size-4" />
        </button>
        <button type="button" aria-label="Random value" className={btn} onClick={() => set(Math.random() * s.spread)}>
          <Shuffle className="size-4" />
        </button>
        <button type="button" aria-label="Increase" className={btn} onClick={() => set(value + s.step)}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}
