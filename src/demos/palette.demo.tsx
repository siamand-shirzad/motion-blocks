import { CalendarDays } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Palette, type Swatch } from "@/blocks/palette";

export const meta: BlockMeta = {
  slug: "palette",
  title: "Palette",
  category: "Inputs & controls",
  interaction: "Press",
  description: "Colour swatches for tagging: the ring springs to the pressed swatch and the preview floods with the colour from where you pressed.",
  controls: [
    { name: "swatchSize", label: "Swatch size", type: "range", min: 20, max: 36, default: 28, unit: "px" },
    { name: "shape", label: "Shape", type: "select", options: ["circle", "squircle"], default: "circle" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

const preview = (s: Swatch) => (
  <div className="flex items-center gap-3 p-4">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-background shadow-card transition-colors duration-500" style={{ background: s.color }}>
      <CalendarDays className="size-5" />
    </span>
    <span className="flex min-w-0 flex-col leading-tight">
      <span className="text-sm font-semibold">Spring campaign</span>
      <span className="text-xs text-muted-foreground">Shared calendar · {s.name}</span>
    </span>
  </div>
);

export default function Demo({ swatchSize, shape, bounce }: { swatchSize: number; shape: string; bounce: number }) {
  return <Palette label="Calendar colour" defaultValue="Teal" swatchSize={swatchSize} shape={shape as "circle" | "squircle"} bounce={bounce} preview={preview} />;
}
