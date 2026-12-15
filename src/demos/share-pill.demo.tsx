import type { BlockMeta } from "@/gallery/types";
import { SharePill } from "@/blocks/share-pill";

export const meta: BlockMeta = {
  slug: "share-pill",
  title: "Share pill",
  category: "Navigation & layout",
  interaction: "Hover",
  description: "A compact Share pill that opens sideways on hover, staggering in its share targets. Copy link swaps to a tick when it lands on the clipboard.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 120, default: 40, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "keepLabel", label: "Keep label", type: "boolean", default: false },
  ],
};

export default function Demo({ stagger, bounce, keepLabel }: { stagger: number; bounce: number; keepLabel: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 pt-6">
      <p className="text-xs text-muted-foreground">The 2026 State of Design report</p>
      <SharePill url="https://example.com/state-of-design-2026" stagger={stagger} bounce={bounce} keepLabel={keepLabel} />
    </div>
  );
}
