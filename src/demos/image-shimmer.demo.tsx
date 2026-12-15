import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { ImageShimmer } from "@/blocks/image-shimmer";

export const meta: BlockMeta = {
  slug: "image-shimmer",
  title: "Image shimmer",
  category: "Media & players",
  interaction: "Loading",
  description: "A shimmering placeholder that holds an image's space, then brings the picture into focus from a blur, or wipes it in, when it loads.",
  controls: [
    { name: "reveal", label: "Reveal", type: "select", options: ["blur", "wipe"], default: "blur" },
    { name: "delay", label: "Load time", type: "range", min: 400, max: 5000, step: 100, default: 1800, unit: "ms" },
    { name: "blur", label: "Blur", type: "range", min: 0, max: 40, default: 16, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ reveal, delay, blur, corner }: { reveal: "blur" | "wipe"; delay: number; blur: number; corner: number }) {
  const [run, setRun] = useState(0);
  const [loaded, setLoaded] = useState(false);

  // Pretend to download the picture, then show it.
  useEffect(() => {
    setLoaded(false);
    const t = window.setTimeout(() => setLoaded(true), delay);
    return () => window.clearTimeout(t);
  }, [run, delay]);

  return (
    <figure className="flex w-64 flex-col gap-2">
      <ImageShimmer loaded={loaded} reveal={reveal} blur={blur} corner={corner} aspect="16 / 10" />
      <figcaption className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Dolomites, golden hour</span>
        <button
          type="button"
          onClick={() => setRun((r) => r + 1)}
          className="-me-2 flex h-10 items-center gap-1.5 rounded-lg px-2 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <RotateCcw className="size-3.5" /> Reload
        </button>
      </figcaption>
    </figure>
  );
}
