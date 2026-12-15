import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { DustDelete, DustRestore, type DustItem } from "@/blocks/dust-delete";

export const meta: BlockMeta = {
  slug: "dust-delete",
  title: "Dust delete",
  category: "Lists & gestures",
  interaction: "Press",
  description: "Deleting a row makes it crumble into dust that drifts away before the list closes the gap. A memorable delete for low-stakes items.",
  controls: [
    { name: "grain", label: "Grain", type: "range", min: 2, max: 6, default: 3, unit: "px" },
    { name: "duration", label: "Sweep", type: "range", min: 400, max: 2000, step: 100, default: 900, unit: "ms" },
    { name: "drift", label: "Drift", type: "range", min: 0, max: 100, default: 50 },
  ],
};

const FILES: DustItem[] = [
  { id: "1", title: "Q3 board deck.key", meta: "12.4 MB · edited yesterday" },
  { id: "2", title: "Brand guidelines v2.pdf", meta: "3.1 MB · edited 3 days ago" },
  { id: "3", title: "Old pricing (draft).xlsx", meta: "240 KB · edited in March" },
];

export default function Demo({ grain, duration, drift }: { grain: number; duration: number; drift: number }) {
  const [files, setFiles] = useState(FILES);
  return (
    <div className="flex w-80 max-w-full flex-col items-center gap-2">
      <DustDelete items={files} onDelete={(id) => setFiles((f) => f.filter((x) => x.id !== id))} grain={grain} duration={duration} drift={drift} className="w-full" />
      {files.length < FILES.length && <DustRestore onClick={() => setFiles(FILES)} />}
    </div>
  );
}
