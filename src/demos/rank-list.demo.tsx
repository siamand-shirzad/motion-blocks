import type { BlockMeta } from "@/gallery/types";
import { RankList } from "@/blocks/rank-list";

export const meta: BlockMeta = {
  slug: "rank-list",
  title: "Rank list",
  category: "Lists & gestures",
  interaction: "Drag",
  description: "A drag-to-rank podium list where top slots stand out and moved items show their rank delta. Works with pointer drag, row buttons or Alt+Arrow keys.",
  controls: [
    { name: "podiumLimit", label: "Podium slots", type: "range", min: 1, max: 4, default: 3 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 32 },
    { name: "showDelta", label: "Show deltas", type: "boolean", default: true },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ podiumLimit, bounce, showDelta, sound }: { podiumLimit: number; bounce: number; showDelta: boolean; sound: boolean }) {
  return <RankList podiumLimit={podiumLimit} bounce={bounce} showDelta={showDelta} sound={sound} />;
}
