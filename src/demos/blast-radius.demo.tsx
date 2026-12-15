import type { BlockMeta } from "@/gallery/types";
import { BlastRadius } from "@/blocks/blast-radius";

export const meta: BlockMeta = {
  slug: "blast-radius",
  title: "Blast radius",
  category: "Data & charts",
  interaction: "Hover",
  description: "A service dependency map. Hover or tab to a service to see the outage ripple out, hop by hop, to everything that depends on it.",
  controls: [
    { name: "stagger", label: "Hop delay", type: "range", min: 0, max: 400, default: 180, unit: "ms" },
    { name: "ripples", label: "Ripples", type: "range", min: 0, max: 4, default: 2 },
    { name: "rippleSpeed", label: "Ripple speed", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ stagger, ripples, rippleSpeed }: { stagger: number; ripples: number; rippleSpeed: number }) {
  return <BlastRadius stagger={stagger} ripples={ripples} rippleSpeed={rippleSpeed} />;
}
