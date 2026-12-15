import type { BlockMeta } from "@/gallery/types";
import { DotSwarm } from "@/blocks/dot-swarm";

export const meta: BlockMeta = {
  slug: "dot-swarm",
  title: "Dot swarm",
  category: "Text & effects",
  interaction: "Hover",
  description: "A scatter of coloured dots that swarm the pointer, each circling on its own orbit, and drift back home when it leaves.",
  controls: [
    { name: "count", label: "Dots", type: "range", min: 30, max: 400, step: 10, default: 140 },
    { name: "speed", label: "Speed", type: "range", min: 0, max: 100, default: 50 },
    { name: "orbit", label: "Orbit", type: "range", min: 16, max: 120, default: 46, unit: "px" },
  ],
};

export default function Demo({ count, speed, orbit }: { count: number; speed: number; orbit: number }) {
  return <DotSwarm className="w-[20rem] max-w-full" count={count} speed={speed} orbit={orbit} />;
}
