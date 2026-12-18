import type { BlockMeta } from "@/gallery/types";
import { TriageInbox } from "@/blocks/triage-inbox";

export const meta: BlockMeta = {
  slug: "triage-inbox",
  title: "Triage inbox",
  category: "App components",
  interaction: "Press",
  description: "Sort incoming task requests one at a time into Today, Snooze, or Archive. Each card glides off in the direction of your choice with one-click undo.",
  controls: [{ name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 }],
};

export default function Demo({ bounce }: { bounce: number }) {
  return <TriageInbox bounce={bounce} />;
}
