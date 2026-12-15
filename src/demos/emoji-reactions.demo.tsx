import type { BlockMeta } from "@/gallery/types";
import { EmojiReactions } from "@/blocks/emoji-reactions";

export const meta: BlockMeta = {
  slug: "emoji-reactions",
  title: "Emoji reactions",
  category: "Inputs & controls",
  interaction: "Hover",
  description: "A reaction row for messages. Hover the smiley for a dock-like tray of emoji that magnify under the pointer; pick one to add a counted chip.",
  controls: [
    { name: "magnify", label: "Magnify", type: "range", min: 1, max: 2.5, step: 0.1, default: 1.7, unit: "×" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 80, default: 30, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ magnify, stagger, bounce }: { magnify: number; stagger: number; bounce: number }) {
  return (
    <div className="flex w-80 max-w-full flex-col gap-3 rounded-2xl border bg-card p-4 pt-5 shadow-card">
      <div className="flex gap-2.5">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">PR</span>
        <div className="text-sm">
          <p><span className="font-medium">Priya Raman</span> <span className="text-xs text-muted-foreground">10:42 AM</span></p>
          <p className="mt-0.5">v2.4 is out 🚀 Dark mode, faster search and 31 bug fixes.</p>
        </div>
      </div>
      <EmojiReactions magnify={magnify} stagger={stagger} bounce={bounce} className="ps-10" />
    </div>
  );
}
