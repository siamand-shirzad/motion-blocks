import type { BlockMeta } from "@/gallery/types";
import { AiCommandSearch } from "@/blocks/ai-command-search";

export const meta: BlockMeta = {
  slug: "ai-command-search",
  title: "AI command search",
  category: "ai-interfaces",
  interaction: "Type",
  description: "A command search popover. Type to filter grouped results with highlighted matches, move with the arrow keys and press Enter to run one.",
  controls: [
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ corner, sound }: { corner: number; sound: boolean }) {
  return (
    <div className="flex min-h-[20rem] w-full justify-center">
      <AiCommandSearch corner={corner} sound={sound} />
    </div>
  );
}
