import type { BlockMeta } from "@/gallery/types";
import { AiSelectionActions } from "@/blocks/ai-selection-actions";

export const meta: BlockMeta = {
  slug: "ai-selection-actions",
  title: "AI selection actions",
  category: "ai-interfaces",
  interaction: "Press",
  description: "Select words in the paragraph and a toolbar floats over them. Pick Explain, Improve, Shorten, Tone or Grammar and the selection is rewritten as it streams in.",
  controls: [
    { name: "speed", label: "Stream speed", type: "range", min: 1, max: 8, default: 3, unit: "ch" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ speed, corner, sound }: { speed: number; corner: number; sound: boolean }) {
  return <AiSelectionActions speed={speed} corner={corner} sound={sound} />;
}
