import type { BlockMeta } from "@/gallery/types";
import { AvatarEditor } from "@/blocks/avatar-editor";

export const meta: BlockMeta = {
  slug: "avatar-editor",
  title: "Avatar editor",
  category: "app-components",
  interaction: "Drag",
  description: "Frame a photo inside a circular crop. Drag to position, zoom with the slider or wheel, upload your own or drop a file, then apply to export a PNG.",
  controls: [
    { name: "size", label: "Stage size", type: "range", min: 180, max: 300, step: 10, default: 220, unit: "px" },
    { name: "maxZoom", label: "Max zoom", type: "range", min: 1.5, max: 5, step: 0.5, default: 3, unit: "x" },
  ],
};

export default function Demo({ size, maxZoom }: { size: number; maxZoom: number }) {
  return <AvatarEditor size={size} maxZoom={maxZoom} />;
}
