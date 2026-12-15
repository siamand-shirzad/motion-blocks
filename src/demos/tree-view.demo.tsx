import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { TreeView } from "@/blocks/tree-view";

export const meta: BlockMeta = {
  slug: "tree-view",
  title: "Tree view",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A file tree whose folders spring open under faint indent guides while a highlight glides to the selected file. Fully keyboard-driven.",
  controls: [
    { name: "indent", label: "Indent", type: "range", min: 10, max: 28, default: 16, unit: "px" },
    { name: "showGuides", label: "Guides", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
  ],
};

export default function Demo({ indent, showGuides, bounce }: { indent: number; showGuides: boolean; bounce: number }) {
  const [file, setFile] = useState("App.tsx");
  return (
    <div className="flex flex-col items-center gap-2">
      <TreeView indent={indent} showGuides={showGuides} bounce={bounce} onSelect={(n) => !n.children && setFile(n.name)} />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Open: <span dir="ltr" className="font-medium text-foreground">{file}</span>
      </p>
    </div>
  );
}
