import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { GlassToolbar } from "@/blocks/glass-toolbar";

export const meta: BlockMeta = {
  slug: "glass-toolbar",
  title: "Glass toolbar",
  category: "iOS & Liquid Glass",
  interaction: "Hover",
  description: "A floating Liquid Glass toolbar where one hover lozenge flows between tools like liquid, with a glass tooltip riding above it.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 100, default: 55 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
    { name: "tooltips", label: "Tooltips", type: "boolean", default: true },
  ],
};

/** A landscape "photo" built from gradients, with a scribble showing the chosen tool. */
function Photo({ brush }: { brush: string }) {
  const stroke = brush === "marker" ? { color: "var(--warning)", width: 14, opacity: 0.55 } : brush === "eraser" ? { color: "var(--background)", width: 10, opacity: 0.35 } : { color: "var(--destructive)", width: 4, opacity: 1 };
  return (
    <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(180deg, var(--chart-2), var(--chart-1) 55%, var(--chart-4))" }}>
      <div className="absolute end-10 top-8 size-16 rounded-full" style={{ background: "radial-gradient(circle, var(--chart-3) 45%, transparent 72%)" }} />
      <svg viewBox="0 0 320 240" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d="M0 170 L70 110 L120 150 L190 85 L260 145 L320 115 V240 H0Z" fill="var(--chart-5)" opacity="0.8" />
        <path d="M0 200 C90 175 170 215 320 185 V240 H0Z" fill="var(--primary)" />
        <path d="M70 70 C110 40 150 95 200 60 S260 70 270 50" fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinecap="round" opacity={stroke.opacity} />
      </svg>
    </div>
  );
}

export default function Demo({ stretch, bounce, refraction, tooltips }: { stretch: number; bounce: number; refraction: number; tooltips: boolean }) {
  const [brush, setBrush] = useState("pen");
  const [last, setLast] = useState("Hover the tools");
  return (
    <div className="relative isolate flex h-60 w-80 max-w-full flex-col items-center justify-end gap-2 overflow-hidden rounded-3xl pb-5">
      <Photo brush={brush} />
      <p className="text-xs font-medium text-primary-foreground drop-shadow-sm" aria-live="polite">{last}</p>
      <GlassToolbar
        label="Markup"
        picked={{ brush }}
        onAction={(tool) => {
          if (tool.pick === "brush") setBrush(tool.id);
          setLast(tool.label);
        }}
        stretch={stretch}
        bounce={bounce}
        refraction={refraction}
        tooltips={tooltips}
      />
    </div>
  );
}
