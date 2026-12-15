import type { BlockMeta } from "@/gallery/types";
import { ChatThread } from "@/blocks/chat-thread";

export const meta: BlockMeta = {
  slug: "chat-thread",
  title: "Chat thread",
  category: "App components",
  interaction: "Type",
  layout: "wide",
  description: "A one-to-one conversation with grouped bubbles, day labels, read ticks, replies and a typing indicator. Type and press Enter; the other side answers.",
  controls: [
    { name: "autoReply", label: "Auto reply", type: "boolean", default: true },
    { name: "showAvatars", label: "Avatars", type: "boolean", default: true },
    { name: "showStatus", label: "Read ticks", type: "boolean", default: true },
    { name: "corner", label: "Bubble corner", type: "range", min: 6, max: 24, default: 18, unit: "px" },
  ],
};

export default function Demo({ autoReply, showAvatars, showStatus, corner }: { autoReply: boolean; showAvatars: boolean; showStatus: boolean; corner: number }) {
  return (
    <div className="h-[24rem] w-full max-w-md">
      <ChatThread autoReply={autoReply} showAvatars={showAvatars} showStatus={showStatus} corner={corner} />
    </div>
  );
}
