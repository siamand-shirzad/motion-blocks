import type { BlockMeta } from "@/gallery/types";
import { PinBoard } from "@/blocks/pin-board";

export const meta: BlockMeta = {
  slug: "pin-board",
  title: "Pin board",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  description: "A dot-grid sticky-note board where you drop notes, drag them with velocity tilt, edit inline and tie related notes together with curved threads.",
  controls: [
    { name: "showGrid", label: "Show grid", type: "boolean", default: true },
    { name: "showLinks", label: "Show threads", type: "boolean", default: true },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ showGrid, showLinks, sound }: { showGrid: boolean; showLinks: boolean; sound: boolean }) {
  return <PinBoard showGrid={showGrid} showLinks={showLinks} sound={sound} />;
}
