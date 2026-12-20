import type { BlockMeta } from "@/gallery/types";
import { AiCodeBlock } from "@/blocks/ai-code-block";

export const meta: BlockMeta = {
  slug: "ai-code-block",
  title: "AI code block",
  category: "ai-interfaces",
  interaction: "Press",
  description: "A line-numbered listing with a Code / Diff toggle, lightweight theme-token syntax colouring and a copy button that turns into a tick.",
  controls: [
    { name: "fontSize", label: "Font size", type: "range", min: 10, max: 16, step: 0.5, default: 12.5, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ fontSize, corner, sound }: { fontSize: number; corner: number; sound: boolean }) {
  return <AiCodeBlock fontSize={fontSize} corner={corner} sound={sound} />;
}
