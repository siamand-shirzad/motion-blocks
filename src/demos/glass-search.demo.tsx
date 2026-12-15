import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { GlassSearch } from "@/blocks/glass-search";

export const meta: BlockMeta = {
  slug: "glass-search",
  title: "Glass search",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The iOS 26 search button: tap it and the glass flows open into a field while a close button buds off and splits away. Escape folds it back.",
  controls: [
    { name: "width", label: "Open width", type: "range", min: 180, max: 300, default: 256, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
  ],
};

const PLACES = ["Blue Bottle Coffee", "Dolores Park", "Ferry Building", "Golden Gate Bridge", "Mission Bay Library", "Tartine Bakery"];

/** A street map drawn with gradients and strokes, so the glass has detail to bend. */
function MapBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(160deg, color-mix(in oklch, var(--chart-2) 45%, var(--background)), color-mix(in oklch, var(--chart-3) 35%, var(--background)))" }}>
      <svg viewBox="0 0 320 256" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <path d="M-10 200 C60 170 90 240 170 205 S280 150 340 175 V270 H-10Z" fill="var(--chart-1)" opacity="0.55" />
        <rect x="190" y="30" width="90" height="60" rx="14" fill="var(--success)" opacity="0.45" />
        <g fill="none" stroke="var(--card)" strokeLinecap="round">
          <path d="M-10 60 L330 120" strokeWidth="9" />
          <path d="M80 -10 L130 270" strokeWidth="7" />
          <path d="M-10 150 L330 90" strokeWidth="5" />
          <path d="M230 -10 L210 270" strokeWidth="6" />
        </g>
        <g fill="none" stroke="var(--warning)" strokeLinecap="round">
          <path d="M-10 60 L330 120" strokeWidth="3" />
        </g>
        <circle cx="150" cy="128" r="9" fill="var(--primary)" />
        <circle cx="150" cy="128" r="18" fill="var(--primary)" opacity="0.2" />
      </svg>
    </div>
  );
}

export default function Demo({ width, bounce, refraction }: { width: number; bounce: number; refraction: number }) {
  const [found, setFound] = useState<string | null>(null);
  return (
    <div className="relative isolate h-64 w-80 max-w-full overflow-hidden rounded-3xl p-4">
      <MapBackdrop />
      <GlassSearch placeholder="Search Maps" suggestions={PLACES} onSearch={setFound} maxResults={3} width={width} bounce={bounce} refraction={refraction} />
      <p className="absolute inset-x-4 bottom-3 truncate text-center text-xs font-medium text-foreground/80" aria-live="polite">
        {found ? `Directions to ${found}` : "Tap the search button"}
      </p>
    </div>
  );
}
