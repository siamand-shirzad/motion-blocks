import type { BlockMeta } from "@/gallery/types";
import { AiChatInput } from "@/blocks/ai-chat-input";

export const meta: BlockMeta = {
  slug: "ai-chat-input",
  title: "AI chat input",
  category: "Inputs & controls",
  interaction: "Type",
  description: "An assistant composer that grows as you type; its button morphs from mic to send to stop, and a simulated reply streams in word by word.",
  controls: [
    { name: "maxRows", label: "Max lines", type: "range", min: 2, max: 8, default: 5 },
    { name: "streamSpeed", label: "Stream speed", type: "range", min: 15, max: 150, default: 55, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 22, unit: "px" },
  ],
};

export default function Demo({ maxRows, streamSpeed, corner }: { maxRows: number; streamSpeed: number; corner: number }) {
  return (
    <div className="flex min-h-[14rem] w-full max-w-80 flex-col justify-end">
      <AiChatInput placeholder="Ask to summarise the Q3 report…" maxRows={maxRows} streamSpeed={streamSpeed} corner={corner} />
    </div>
  );
}
