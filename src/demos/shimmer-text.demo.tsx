import { Sparkles } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { ShimmerText } from "@/blocks/shimmer-text";

export const meta: BlockMeta = {
  slug: "shimmer-text",
  title: "Shimmer text",
  category: "Text & effects",
  interaction: "Loading",
  description: "Text with a band of light sliding across it: the go-to label for AI generation and background work. It stays real, readable text.",
  controls: [
    { name: "text", label: "Text", type: "text", default: "Generating your report…" },
    { name: "duration", label: "Sweep", type: "range", min: 0.6, max: 4, step: 0.1, default: 1.8, unit: "s" },
    { name: "spread", label: "Band", type: "range", min: 5, max: 50, default: 18, unit: "%" },
    { name: "pause", label: "Pause", type: "range", min: 0, max: 2, step: 0.1, default: 0.3, unit: "s" },
  ],
};

export default function Demo({ text, duration, spread, pause }: { text: string; duration: number; spread: number; pause: number }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <ShimmerText duration={duration} spread={spread} pause={pause} className="text-2xl font-semibold tracking-tight">
        {text}
      </ShimmerText>
      <div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm shadow-card">
        <Sparkles className="size-4 text-primary" />
        <ShimmerText duration={duration} spread={spread} pause={pause}>Summarising 14 comments</ShimmerText>
      </div>
    </div>
  );
}
