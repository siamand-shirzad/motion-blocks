import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { SkeletonMorphCard } from "@/blocks/skeleton-morph";

export const meta: BlockMeta = {
  slug: "skeleton-morph",
  title: "Skeleton morph",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "Loading placeholders that reshape into the real content in place, piece by piece, instead of popping. Press Load to see it.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 200, default: 70, unit: "ms" },
    { name: "shimmer", label: "Shimmer", type: "boolean", default: true },
    { name: "corner", label: "Corner", type: "range", min: 6, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ stagger, shimmer, corner }: { stagger: number; shimmer: boolean; corner: number }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="flex flex-col items-center gap-3">
      <SkeletonMorphCard loaded={loaded} stagger={stagger} shimmer={shimmer} corner={corner} />
      <button
        type="button"
        onClick={() => setLoaded((l) => !l)}
        className="h-10 rounded-lg border bg-card px-4 text-sm font-medium shadow-card outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {loaded ? "Reset" : "Load profile"}
      </button>
    </div>
  );
}
