import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { ExpandingSearch } from "@/blocks/seek";

export const meta: BlockMeta = {
  slug: "seek",
  title: "Expanding search",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A round search icon that opens into a field on a spring and leans gently toward the cursor. It stays open while it holds text; Escape folds it away.",
  controls: [
    { name: "give", label: "Give", type: "range", min: 0, max: 100, default: 40 },
    { name: "width", label: "Open width", type: "range", min: 180, max: 320, default: 260, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

const FILES = ["Quarterly report.pdf", "Brand guidelines.fig", "Onboarding checklist.md", "Roadmap 2027.key", "Customer interviews.docx", "Pricing experiments.xlsx"];

export default function Demo({ give, width, bounce }: { give: number; width: number; bounce: number }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const hits = q ? FILES.filter((f) => f.toLowerCase().includes(q)) : [];
  return (
    <div className="flex h-40 w-full max-w-xs flex-col items-start gap-2">
      <ExpandingSearch value={query} onChange={setQuery} width={width} give={give} bounce={bounce} placeholder="Search files…" label="Search files" />
      <ul className="flex w-full flex-col gap-1 ps-2 text-sm" aria-live="polite">
        {hits.slice(0, 3).map((f) => (
          <li key={f} className="truncate text-muted-foreground">{f}</li>
        ))}
        {q && hits.length === 0 && <li className="text-muted-foreground">No files match “{query}”</li>}
      </ul>
    </div>
  );
}
