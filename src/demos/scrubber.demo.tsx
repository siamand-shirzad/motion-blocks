import type { BlockMeta } from "@/gallery/types";
import { Scrubber } from "@/blocks/scrubber";

export const meta: BlockMeta = {
  slug: "scrubber",
  title: "Scrubber",
  category: "Media & players",
  interaction: "Hover",
  description: "A video card you skim by hovering: the picture scrubs through the clip and a preview frame with its timestamp springs along after the pointer.",
  controls: [
    { name: "frames", label: "Frames", type: "range", min: 4, max: 60, default: 24 },
    { name: "preview", label: "Preview frame", type: "boolean", default: true },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 14, unit: "px" },
  ],
};

export default function Demo({ frames, preview, corner }: { frames: number; preview: boolean; corner: number }) {
  return <Scrubber title="Sunrise over Big Sur" duration={94} frames={frames} preview={preview} corner={corner} />;
}
