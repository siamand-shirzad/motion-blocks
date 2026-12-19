import type { BlockMeta } from "@/gallery/types";
import { TimelineLanes } from "@/blocks/timeline-lanes";

export const meta: BlockMeta = {
  slug: "timeline-lanes",
  title: "Timeline lanes",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "wide",
  description: "An interactive lane scheduler with draggable task bars, resizable edges, milestone diamonds and live dependency arrows. Supports undo/redo and keyboard nudging.",
  controls: [
    { name: "weeks", label: "Weeks", type: "range", min: 6, max: 12, default: 8 },
    { name: "showDependencies", label: "Show links", type: "boolean", default: true },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ weeks, showDependencies, sound }: { weeks: number; showDependencies: boolean; sound: boolean }) {
  return <TimelineLanes weeks={weeks} showDependencies={showDependencies} sound={sound} />;
}
