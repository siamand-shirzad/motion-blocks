import type { BlockMeta } from "@/gallery/types";
import { UploadDropzone } from "@/blocks/upload-dropzone";

export const meta: BlockMeta = {
  slug: "upload-dropzone",
  title: "Upload dropzone",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A file dropzone that reaches for your files as you drag them over, then lists each upload with its own progress bar. Oversized files shake and are refused.",
  controls: [
    { name: "maxSizeMb", label: "Size limit", type: "range", min: 5, max: 100, step: 5, default: 25, unit: "MB" },
    { name: "speed", label: "Upload speed", type: "range", min: 1, max: 20, default: 6, unit: "MB/s" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ maxSizeMb, speed, corner }: { maxSizeMb: number; speed: number; corner: number }) {
  return <UploadDropzone maxSizeMb={maxSizeMb} speed={speed} corner={corner} />;
}
