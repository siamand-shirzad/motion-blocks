import { useState } from "react";
import { Sun, SunDim, Volume1, Volume2 } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { GlassSlider } from "@/blocks/glass-slider";

export const meta: BlockMeta = {
  slug: "glass-slider",
  title: "Glass slider",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "The iOS 26 slider: grab the thumb and it turns into a glass droplet that stretches as it moves and rubber-bands at the ends. Stepped sliders land where the flick points.",
  controls: [
    { name: "lift", label: "Lift", type: "range", min: 0, max: 80, default: 45, unit: "%" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
  ],
};

const SIZES = ["Extra small", "Small", "Medium", "Default", "Large", "Extra large", "Huge"];

export default function Demo({ lift, bounce, refraction }: { lift: number; bounce: number; refraction: number }) {
  const [volume, setVolume] = useState(62);
  const [brightness, setBrightness] = useState(80);
  const [size, setSize] = useState(3);
  const tuning = { lift, bounce, refraction };
  return (
    <div className="relative isolate flex h-60 w-80 max-w-full items-center justify-center overflow-hidden rounded-3xl p-4">
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(150deg, var(--chart-5), var(--chart-4) 45%, var(--chart-1))" }}>
        <div className="absolute -start-10 top-10 size-40 rounded-full opacity-80" style={{ background: "radial-gradient(circle, var(--chart-3), transparent 65%)" }} />
      </div>
      <div
        className="w-full space-y-1 rounded-3xl px-4 py-3 shadow-raised"
        style={{ background: "color-mix(in oklch, var(--card) 55%, transparent)", backdropFilter: "blur(18px) saturate(1.8)", WebkitBackdropFilter: "blur(18px) saturate(1.8)" }}
      >
        <GlassSlider label="Volume" value={volume} onValueChange={setVolume} valueText={(v) => `${v}%`} startIcon={<Volume1 />} endIcon={<Volume2 />} {...tuning} />
        <GlassSlider label="Brightness" value={brightness} onValueChange={setBrightness} valueText={(v) => `${v}%`} startIcon={<SunDim />} endIcon={<Sun />} {...tuning} />
        <div>
          <GlassSlider
            label="Text size"
            min={0}
            max={6}
            step={1}
            value={size}
            onValueChange={setSize}
            valueText={(v) => SIZES[v]}
            startIcon={<span className="text-[0.7rem] font-semibold">A</span>}
            endIcon={<span className="text-base font-semibold">A</span>}
            {...tuning}
          />
          <p className="text-center text-xs text-muted-foreground">{SIZES[size]}</p>
        </div>
      </div>
    </div>
  );
}
