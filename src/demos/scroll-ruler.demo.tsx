import type { BlockMeta } from "@/gallery/types";
import { ScrollRuler } from "@/blocks/scroll-ruler";

export const meta: BlockMeta = {
  slug: "scroll-ruler",
  title: "Scroll ruler",
  category: "Inputs & controls",
  interaction: "Scroll",
  description: "A horizontal tape-measure dial you scroll, drag or nudge with arrow keys. Ticks snap under the center needle with pitched audio feedback.",
  controls: [
    { name: "tickSpacing", label: "Tick spacing", type: "range", min: 8, max: 20, default: 12, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 20, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ tickSpacing, corner, sound }: { tickSpacing: number; corner: number; sound: boolean }) {
  return (
    <ScrollRuler
      label="Exposure trim"
      min={0}
      max={100}
      step={1}
      majorEvery={10}
      unit="%"
      defaultValue={42}
      tickSpacing={tickSpacing}
      corner={corner}
      sound={sound}
    />
  );
}
