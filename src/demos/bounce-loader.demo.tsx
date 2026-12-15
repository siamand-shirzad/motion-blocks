import type { BlockMeta } from "@/gallery/types";
import { BounceLoader } from "@/blocks/bounce-loader";

export const meta: BlockMeta = {
  slug: "bounce-loader",
  title: "Bounce loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "Playful balls that bounce in turn, squashing on landing with shadows that shrink as they rise. Suits friendly empty and waiting states.",
  controls: [
    { name: "count", label: "Balls", type: "range", min: 1, max: 5, default: 3 },
    { name: "height", label: "Height", type: "range", min: 12, max: 64, default: 32, unit: "px" },
    { name: "duration", label: "Bounce", type: "range", min: 0.4, max: 1.8, step: 0.1, default: 0.9, unit: "s" },
    { name: "squash", label: "Squash", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ count, height, duration, squash }: { count: number; height: number; duration: number; squash: number }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <BounceLoader count={count} height={height} duration={duration} squash={squash} label="Finding available rooms" />
      <p className="text-sm text-muted-foreground">Finding available rooms…</p>
    </div>
  );
}
