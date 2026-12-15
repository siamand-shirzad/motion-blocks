import type { BlockMeta } from "@/gallery/types";
import { AiAutomationSentence } from "@/blocks/ai-automation-sentence";

export const meta: BlockMeta = {
  slug: "ai-automation-sentence",
  title: "AI automation sentence",
  category: "AI interfaces",
  interaction: "Press",
  description: "An automation written as a sentence of editable chips. Each chip opens an option popover and the sentence re-flows with a layout animation.",
  controls: [
    { name: "corner", label: "Corner", type: "range", min: 0, max: 32, default: 20, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ corner, sound }: { corner: number; sound: boolean }) {
  return (
    <div className="flex min-h-[18rem] w-full items-start justify-center">
      <AiAutomationSentence corner={corner} sound={sound} />
    </div>
  );
}
