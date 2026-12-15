import type { BlockMeta } from "@/gallery/types";
import { VolumeHud } from "@/blocks/volume-hud";

export const meta: BlockMeta = {
  slug: "volume-hud",
  title: "Volume HUD",
  category: "iOS & Liquid Glass",
  interaction: "Drag",
  description: "The iOS volume pill in Liquid Glass. Press the side buttons or drag it; past either end it stretches toward your pull and springs back, then slims away when idle.",
  controls: [
    { name: "rubber", label: "Rubber band", type: "range", min: 0.2, max: 1, step: 0.05, default: 0.55 },
    { name: "steps", label: "Button steps", type: "range", min: 8, max: 32, default: 16 },
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 800, default: 500 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 14, unit: "px" },
  ],
};

export default function Demo({ rubber, steps, stiffness, refraction }: { rubber: number; steps: number; stiffness: number; refraction: number }) {
  return <VolumeHud rubber={rubber} steps={steps} stiffness={stiffness} refraction={refraction} />;
}
