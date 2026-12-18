import type { BlockMeta } from "@/gallery/types";
import { WorkTimer } from "@/blocks/work-timer";

export const meta: BlockMeta = {
  slug: "work-timer",
  title: "Work timer",
  category: "App components",
  interaction: "Press",
  description: "Switch between active tasks, start or pause a live focus clock, and log completed sessions into the time-entry strip below.",
  controls: [{ name: "autoStart", label: "Start running", type: "boolean", default: false }],
};

export default function Demo({ autoStart }: { autoStart: boolean }) {
  return <WorkTimer key={String(autoStart)} autoStart={autoStart} />;
}
