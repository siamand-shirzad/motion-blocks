import type { BlockMeta } from "@/gallery/types";
import { LiveVote } from "@/blocks/live-vote";

export const meta: BlockMeta = {
  slug: "live-vote",
  title: "Live vote",
  category: "Feedback & status",
  interaction: "Press",
  description: "A poll whose results arrive live. Press an option to vote; bars spring to their shares and keep shifting as other votes trickle in.",
  controls: [
    { name: "activity", label: "Activity", type: "range", min: 0, max: 100, default: 50 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "revealResults", label: "Show results first", type: "boolean", default: false },
  ],
};

export default function Demo({ activity, bounce, revealResults }: { activity: number; bounce: number; revealResults: boolean }) {
  return <LiveVote activity={activity} bounce={bounce} revealResults={revealResults} />;
}
