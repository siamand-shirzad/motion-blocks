import type { BlockMeta } from "@/gallery/types";
import { AiPromptBar } from "@/blocks/ai-prompt-bar";

export const meta: BlockMeta = {
  slug: "ai-prompt-bar",
  title: "AI prompt bar",
  category: "AI interfaces",
  interaction: "Type",
  description: "A composer with an @ source popover, / commands, a model picker and a dictation button with a live recording state. Enter sends.",
  controls: [{ name: "sound", label: "Sound", type: "boolean", default: true }],
};

export default function Demo({ sound }: { sound: boolean }) {
  return (
    <div className="pt-40">
      <AiPromptBar sound={sound} />
    </div>
  );
}
