import type { BlockMeta } from "@/gallery/types";
import { Particles, type ParticlesMode } from "@/blocks/particles";

export const meta: BlockMeta = {
  slug: "particles",
  title: "Particles",
  category: "Text & effects",
  interaction: "Hover",
  description: "A drifting constellation of points linked by faint lines; the pointer joins in, pushing points away or gathering them close.",
  controls: [
    { name: "count", label: "Points", type: "range", min: 20, max: 160, step: 5, default: 70 },
    { name: "link", label: "Link distance", type: "range", min: 40, max: 160, default: 90, unit: "px" },
    { name: "speed", label: "Speed", type: "range", min: 0, max: 100, default: 35 },
    { name: "mode", label: "Pointer", type: "select", options: ["repel", "attract"], default: "repel" },
  ],
};

export default function Demo({ count, link, speed, mode }: { count: number; link: number; speed: number; mode: string }) {
  return <Particles className="w-[20rem] max-w-full" count={count} link={link} speed={speed} mode={mode as ParticlesMode} />;
}
