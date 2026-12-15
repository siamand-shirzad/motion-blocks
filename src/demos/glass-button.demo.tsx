import { useState } from "react";
import { Pause, Play, Plus, SkipBack, SkipForward, Check } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { GlassButton } from "@/blocks/glass-button";

export const meta: BlockMeta = {
  slug: "glass-button",
  title: "Glass button",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "An iOS 26 Liquid Glass button that squeezes, glows under the finger and leans toward the pointer while held. Drag away to cancel, like UIKit.",
  controls: [
    { name: "blur", label: "Blur", type: "range", min: 0, max: 24, default: 12, unit: "px" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 80, default: 40, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
    { name: "variant", label: "Main button", type: "select", options: ["tinted", "clear"], default: "tinted" },
  ],
};

/** Sunset album art drawn with gradients, so the glass has something to bend. */
function Backdrop() {
  return (
    <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(165deg, var(--chart-4), var(--chart-5) 50%, var(--chart-3))" }}>
      <div className="absolute start-[12%] top-[14%] size-28 rounded-full" style={{ background: "radial-gradient(circle, var(--chart-3) 35%, transparent 70%)" }} />
      <div className="absolute inset-0 opacity-35" style={{ background: "repeating-linear-gradient(90deg, var(--background) 0 2px, transparent 2px 22px)" }} />
      <svg viewBox="0 0 320 224" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d="M0 140 C60 110 120 165 180 132 S280 100 320 122 V224 H0Z" fill="var(--chart-1)" opacity="0.85" />
        <path d="M0 178 C80 150 150 200 230 168 S300 160 320 166 V224 H0Z" fill="var(--primary)" />
      </svg>
    </div>
  );
}

export default function Demo({ blur, refraction, bounce, variant }: { blur: number; refraction: number; bounce: number; variant: "tinted" | "clear" }) {
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState(false);
  const glass = { blur, refraction, bounce };
  return (
    <div className="relative isolate flex h-60 w-80 max-w-full flex-col items-center justify-center gap-5 overflow-hidden rounded-3xl">
      <Backdrop />
      <div className="relative flex items-center gap-3">
        <GlassButton size="icon" icon={<SkipBack />} {...glass}>Previous track</GlassButton>
        <GlassButton size="icon" icon={playing ? <Pause /> : <Play />} onClick={() => setPlaying((p) => !p)} aria-pressed={playing} {...glass} className="[&>span]:size-14">
          {playing ? "Pause" : "Play"}
        </GlassButton>
        <GlassButton size="icon" icon={<SkipForward />} {...glass}>Next track</GlassButton>
      </div>
      <GlassButton variant={variant} icon={saved ? <Check /> : <Plus />} onClick={() => setSaved((s) => !s)} {...glass}>
        {saved ? "In your library" : "Add to library"}
      </GlassButton>
    </div>
  );
}
