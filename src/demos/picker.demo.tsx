import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { Picker } from "@/blocks/picker";

export const meta: BlockMeta = {
  slug: "picker",
  title: "Picker",
  category: "Inputs & controls",
  interaction: "Select",
  description: "A select whose list opens over the trigger with the chosen row exactly where its text was. Rows ripple in and the highlight slides between them.",
  controls: [
    { name: "alignSelected", label: "Open over trigger", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "corner", label: "Corner", type: "range", min: 6, max: 20, default: 12, unit: "px" },
  ],
};

const typefaces = [
  { value: "sans", label: "Sans", hint: "Aa", style: { fontFamily: "ui-sans-serif, system-ui, sans-serif" } },
  { value: "serif", label: "Serif", hint: "Aa", style: { fontFamily: "ui-serif, Georgia, serif" } },
  { value: "mono", label: "Mono", hint: "Aa", style: { fontFamily: "ui-monospace, Menlo, monospace" } },
  { value: "rounded", label: "Rounded", hint: "Aa", style: { fontFamily: "ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif" } },
  { value: "humanist", label: "Humanist", hint: "Aa", style: { fontFamily: "Optima, Candara, 'Gill Sans', sans-serif" } },
];

export default function Demo({ alignSelected, bounce, corner }: { alignSelected: boolean; bounce: number; corner: number }) {
  const [face, setFace] = useState("serif");
  const style = typefaces.find((t) => t.value === face)?.style;
  return (
    <div className="flex min-h-[14rem] flex-col items-center justify-center gap-3">
      <p className="text-xs text-muted-foreground">Heading typeface</p>
      <Picker label="Heading typeface" options={typefaces} value={face} onChange={setFace} alignSelected={alignSelected} bounce={bounce} corner={corner} />
      <p className="text-lg font-semibold" style={style}>
        Quarterly design review
      </p>
    </div>
  );
}
