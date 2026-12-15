import type { BlockMeta } from "@/gallery/types";
import { Slingshot } from "@/blocks/slingshot";

export const meta: BlockMeta = {
  slug: "slingshot",
  title: "Slingshot",
  category: "Lists & gestures",
  interaction: "Drag",
  description: "Pull the stone back in the band, aim along the predicted arc and let go to pop the balloons. A small physics toy for empty states and playful onboarding.",
  controls: [
    { name: "power", label: "Power", type: "range", min: 5, max: 14, step: 0.5, default: 9 },
    { name: "gravity", label: "Gravity", type: "range", min: 400, max: 1600, step: 50, default: 900, unit: "px/s²" },
    { name: "trajectory", label: "Show arc", type: "boolean", default: true },
  ],
};

export default function Demo({ power, gravity, trajectory }: { power: number; gravity: number; trajectory: boolean }) {
  return <Slingshot power={power} gravity={gravity} trajectory={trajectory} />;
}
