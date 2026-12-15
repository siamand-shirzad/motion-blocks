import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { GlassSheet } from "@/blocks/glass-sheet";

export const meta: BlockMeta = {
  slug: "glass-sheet",
  title: "Glass sheet",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "An iOS 26 bottom sheet of Liquid Glass with three detents. Drag or flick the header; it rubber-bands at the ends and flows out to the edges at full height.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "blur", label: "Blur", type: "range", min: 0, max: 30, default: 18, unit: "px" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
  ],
};

const PINS = [
  { x: 22, y: 30 },
  { x: 58, y: 22 },
  { x: 74, y: 48 },
  { x: 38, y: 55 },
  { x: 84, y: 16 },
];

function MapBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(170deg, color-mix(in oklch, var(--chart-2) 50%, var(--background)), color-mix(in oklch, var(--chart-1) 35%, var(--background)))" }}>
      <svg viewBox="0 0 320 256" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <path d="M-10 120 C70 90 120 170 200 130 S300 70 340 100 V-10 H-10Z" fill="var(--success)" opacity="0.3" />
        <g fill="none" stroke="var(--card)" strokeLinecap="round">
          <path d="M-10 40 L330 150" strokeWidth="10" />
          <path d="M120 -10 L90 270" strokeWidth="7" />
          <path d="M-10 200 L330 60" strokeWidth="6" />
          <path d="M250 -10 L270 270" strokeWidth="8" />
        </g>
        <path d="M-10 40 L330 150" fill="none" stroke="var(--warning)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {PINS.map((p, i) => (
        <span key={i} className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-chart-5 shadow-raised ring-2 ring-card" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
          <span className="size-1.5 rounded-full bg-card" />
        </span>
      ))}
    </div>
  );
}

export default function Demo({ bounce, blur, refraction }: { bounce: number; blur: number; refraction: number }) {
  const [detent, setDetent] = useState(1);
  return (
    <div className="relative isolate h-64 w-80 max-w-full overflow-hidden rounded-3xl border">
      <MapBackdrop />
      <p className="absolute start-3 top-3 rounded-full bg-card/70 px-2.5 py-1 text-xs font-medium shadow-card">
        {["Peek", "Half", "Full"][detent]}
      </p>
      <GlassSheet defaultDetent={1} onDetentChange={setDetent} bounce={bounce} blur={blur} refraction={refraction} />
    </div>
  );
}
