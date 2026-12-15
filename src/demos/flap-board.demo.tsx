import type { BlockMeta } from "@/gallery/types";
import { FlapBoard } from "@/blocks/flap-board";

export const meta: BlockMeta = {
  slug: "flap-board",
  title: "Flap board",
  category: "Text & effects",
  interaction: "Press",
  description: "A split-flap departures board. Press for the next update and every cell clatters through the alphabet to its new character, column by column.",
  controls: [
    { name: "speed", label: "Flap speed", type: "range", min: 20, max: 160, default: 60, unit: "ms" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 100, default: 30, unit: "ms" },
  ],
};

export default function Demo({ speed, stagger }: { speed: number; stagger: number }) {
  return <FlapBoard speed={speed} stagger={stagger} />;
}
