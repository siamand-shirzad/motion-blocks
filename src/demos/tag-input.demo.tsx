import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { TagInput } from "@/blocks/tag-input";

export const meta: BlockMeta = {
  slug: "tag-input",
  title: "Tag input",
  category: "Inputs & controls",
  interaction: "Type",
  description: "Type and press Enter or comma to turn words into chips that pop into place. Backspace twice removes the last; a duplicate makes the existing chip shake.",
  controls: [
    { name: "max", label: "Max tags", type: "range", min: 3, max: 12, default: 8 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 14, default: 8, unit: "px" },
  ],
};

export default function Demo({ max, bounce, corner }: { max: number; bounce: number; corner: number }) {
  const [tags, setTags] = useState(["design", "motion", "react"]);
  return (
    <div className="flex w-full max-w-xs flex-col gap-2">
      <p className="text-sm font-medium">Topics</p>
      <TagInput value={tags} onChange={setTags} max={max} bounce={bounce} corner={corner} label="Topics" placeholder="Add a topic…" />
      <p className="text-xs text-muted-foreground">Try adding “Motion” again.</p>
    </div>
  );
}
