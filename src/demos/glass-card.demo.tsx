import type { BlockMeta } from "@/gallery/types";
import { GlassCard } from "@/blocks/glass-card";

export const meta: BlockMeta = {
  slug: "glass-card",
  title: "Glass card",
  category: "iOS & Liquid Glass",
  interaction: "Hover",
  description: "A Liquid Glass widget that tilts toward the pointer while a specular sheen and rim highlight follow the light. Springs back to rest on leave.",
  controls: [
    { name: "tilt", label: "Tilt", type: "range", min: 0, max: 20, default: 10, unit: "°" },
    { name: "sheen", label: "Sheen", type: "range", min: 0, max: 100, default: 60 },
    { name: "blur", label: "Blur", type: "range", min: 0, max: 30, default: 16, unit: "px" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 80, default: 40, unit: "px" },
  ],
};

/** A sky-and-sun scene for the weather glass to sit on. */
function Sky() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(170deg, var(--chart-1), var(--chart-2) 60%, var(--chart-3))" }}>
      <div className="absolute end-6 top-4 size-24 rounded-full" style={{ background: "radial-gradient(circle, var(--warning) 40%, transparent 70%)" }} />
      <div className="absolute start-4 top-16 h-10 w-32 rounded-full opacity-70" style={{ background: "radial-gradient(closest-side, var(--background), transparent)" }} />
      <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: "repeating-linear-gradient(170deg, var(--chart-4) 0 10px, var(--chart-5) 10px 20px)", opacity: 0.6 }} />
    </div>
  );
}

export default function Demo({ tilt, sheen, blur, refraction }: { tilt: number; sheen: number; blur: number; refraction: number }) {
  return (
    <div className="relative isolate flex h-60 w-80 max-w-full items-center justify-center overflow-hidden rounded-3xl p-5">
      <Sky />
      <GlassCard tilt={tilt} sheen={sheen} blur={blur} refraction={refraction} />
    </div>
  );
}
