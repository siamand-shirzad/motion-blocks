import type { BlockMeta } from "@/gallery/types";
import { Huddle } from "@/blocks/huddle";

export const meta: BlockMeta = {
  slug: "huddle",
  title: "Huddle",
  category: "Media & players",
  interaction: "Press",
  description: "A live audio room in a pill: see who's talking, press Join and it opens into the room with speaking rings and mic, camera, share and leave controls.",
  controls: [
    { name: "turn", label: "Turn length", type: "range", min: 1, max: 6, step: 0.2, default: 2.4, unit: "s" },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 32, default: 22, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ turn, corner, bounce }: { turn: number; corner: number; bounce: number }) {
  return <Huddle room="design-crit" turn={turn} corner={corner} bounce={bounce} />;
}
