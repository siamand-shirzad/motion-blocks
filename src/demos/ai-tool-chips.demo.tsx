import type { BlockMeta } from "@/gallery/types";
import { AiToolChips } from "@/blocks/ai-tool-chips";

export const meta: BlockMeta = {
  slug: "ai-tool-chips",
  title: "AI tool chips",
  category: "ai-interfaces",
  interaction: "Hover",
  description: "Code edits, searches and commands as compact chips. Hover or focus one for a detail popover; running chips shimmer.",
  controls: [
    { name: "delay", label: "Hover delay", type: "range", min: 0, max: 500, step: 10, default: 90, unit: "ms" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ delay, sound }: { delay: number; sound: boolean }) {
  return (
    <div className="pt-28">
      <AiToolChips delay={delay} sound={sound} />
    </div>
  );
}
