import type { BlockMeta } from "@/gallery/types";
import { ScreenEmptyStates } from "@/blocks/screen-empty-states";

export const meta: BlockMeta = {
  slug: "screen-empty-states",
  title: "Empty states",
  category: "app-screens",
  interaction: "Press",
  layout: "screen",
  description: "Six illustrated empty states (inbox, projects, search, notifications, team, files) in an arrow-key tablist, each with a primary and secondary action.",
  controls: [
    { name: "initial", label: "Start on", type: "select", options: ["0", "1", "2", "3", "4", "5"], default: "0" },
    { name: "idle", label: "Idle motion", type: "boolean", default: true },
  ],
};

export default function Demo({ initial, idle }: { initial: string; idle: boolean }) {
  return <ScreenEmptyStates key={initial} initial={Number(initial)} idle={idle ? 1 : 0} />;
}
