import type { BlockMeta } from "@/gallery/types";
import { DragSplitList } from "@/blocks/drag-split-list";

export const meta: BlockMeta = {
  slug: "drag-split-list",
  title: "Drag split list",
  category: "lists-gestures",
  section: "Swipe & drag",
  interaction: "Drag",
  tags: ["drag", "drop", "columns", "tasks", "reorder"],
  layout: "wide",
  preview: { mode: "live", minWidth: 360 },
  description: "Two compact buckets where tasks glide between Today and Later by drag-and-drop or a single accessible move button.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 18, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <DragSplitList bounce={bounce} corner={corner} />;
}
