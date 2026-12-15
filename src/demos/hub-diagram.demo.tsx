import type { BlockMeta } from "@/gallery/types";
import { HubDiagram } from "@/blocks/hub-diagram";

export const meta: BlockMeta = {
  slug: "hub-diagram",
  title: "Hub diagram",
  category: "Data & charts",
  interaction: "Hover",
  description: "Your product at the centre with its integrations around it, data packets travelling the spokes. Hover an integration to light its connection and see what flows.",
  controls: [
    { name: "count", label: "Integrations", type: "range", min: 3, max: 8, default: 6 },
    { name: "radius", label: "Radius", type: "range", min: 25, max: 46, default: 38, unit: "%" },
    { name: "speed", label: "Packet speed", type: "range", min: 0, max: 100, default: 50 },
    { name: "showOrbit", label: "Orbit ring", type: "boolean", default: true },
  ],
};

export default function Demo({ count, radius, speed, showOrbit }: { count: number; radius: number; speed: number; showOrbit: boolean }) {
  return <HubDiagram hub="Acme" count={count} radius={radius} speed={speed} showOrbit={showOrbit} />;
}
