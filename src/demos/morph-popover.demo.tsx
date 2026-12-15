import type { BlockMeta } from "@/gallery/types";
import { MorphPopover } from "@/blocks/morph-popover";

export const meta: BlockMeta = {
  slug: "morph-popover",
  title: "Morph popover",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A Feedback pill that grows into its own popover form, then shrinks into a thank-you chip and back. One surface, anchored at the edge you pick.",
  controls: [
    { name: "anchor", label: "Anchor", type: "select", options: ["start", "center", "end"], default: "center" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "corner", label: "Corner", type: "range", min: 6, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ anchor, bounce, corner }: { anchor: "start" | "center" | "end"; bounce: number; corner: number }) {
  const align = anchor === "start" ? "justify-start" : anchor === "end" ? "justify-end" : "justify-center";
  return (
    <div className="flex h-64 w-80 flex-col gap-3">
      <div className={`flex ${align}`}>
        <MorphPopover anchor={anchor} bounce={bounce} corner={corner} />
      </div>
      <div className="flex flex-1 flex-col gap-2 rounded-xl border border-dashed p-3" aria-hidden>
        <div className="h-2.5 w-3/4 rounded-full bg-muted" />
        <div className="h-2.5 w-full rounded-full bg-muted" />
        <div className="h-2.5 w-5/6 rounded-full bg-muted" />
        <div className="h-2.5 w-2/3 rounded-full bg-muted" />
      </div>
    </div>
  );
}
