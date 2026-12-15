import type { BlockMeta } from "@/gallery/types";
import { MusicIsland } from "@/blocks/music-island";

export const meta: BlockMeta = {
  slug: "music-island",
  title: "Music island",
  category: "Media & players",
  interaction: "Press",
  description: "A now-playing live activity: album art and a dancing equaliser in a pill that swells into a mini player with a scrubber and transport controls.",
  controls: [
    { name: "bars", label: "Equaliser bars", type: "range", min: 3, max: 6, default: 4 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "corner", label: "Open corner", type: "range", min: 16, max: 48, default: 36, unit: "px" },
  ],
};

export default function Demo({ bars, bounce, corner }: { bars: number; bounce: number; corner: number }) {
  return (
    <div className="flex h-48 w-full max-w-sm flex-col items-center">
      <MusicIsland bars={bars} bounce={bounce} corner={corner} />
      <p className="mt-auto text-xs text-muted-foreground">Press the island</p>
    </div>
  );
}
