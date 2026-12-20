import type { BlockMeta } from "@/gallery/types";
import { AiLoadingState, type LoadingMode } from "@/blocks/ai-loading-state";

export const meta: BlockMeta = {
  slug: "ai-loading-state",
  title: "AI loading state",
  category: "ai-interfaces",
  interaction: "Press",
  description: "A pixel-grid loader with a shimmering label and an elapsed-time counter. Pick Drive, Dots, Orbit or Surfer to change the animation.",
  controls: [
    { name: "mode", label: "Mode", type: "select", options: ["Drive", "Dots", "Orbit", "Surfer"], default: "Drive" },
    { name: "speed", label: "Speed", type: "range", min: 0.4, max: 2.5, step: 0.1, default: 1 },
    { name: "cell", label: "Pixel size", type: "range", min: 6, max: 14, default: 9, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ mode, speed, cell, sound }: { mode: string; speed: number; cell: number; sound: boolean }) {
  return <AiLoadingState mode={mode as LoadingMode} label="Reading your files" speed={speed} cell={cell} sound={sound} />;
}
