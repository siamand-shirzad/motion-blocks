import type { BlockMeta } from "@/gallery/types";
import { ContextMenu } from "@/blocks/context-menu";

export const meta: BlockMeta = {
  slug: "context-menu",
  title: "Context menu",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The iOS long-press menu. Hold a message: it sinks, then lifts on a spring while the chat blurs and a glass menu grows out of it. Slide onto an item and release to choose.",
  controls: [
    { name: "holdMs", label: "Hold time", type: "range", min: 200, max: 900, step: 50, default: 450, unit: "ms" },
    { name: "lift", label: "Lift", type: "range", min: 1, max: 1.15, step: 0.01, default: 1.05 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 18, unit: "px" },
  ],
};

export default function Demo({ holdMs, lift, bounce, refraction }: { holdMs: number; lift: number; bounce: number; refraction: number }) {
  return <ContextMenu holdMs={holdMs} lift={lift} bounce={bounce} refraction={refraction} />;
}
