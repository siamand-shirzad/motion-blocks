import type { BlockMeta } from "@/gallery/types";
import { MorphLoader } from "@/blocks/morph-loader";

export const meta: BlockMeta = {
  slug: "morph-loader",
  title: "Morph loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "One shape that morphs from square to circle to diamond to leaf, turning with a springy snap. A brand-friendly loader for splash and empty screens.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 20, max: 96, default: 44, unit: "px" },
    { name: "duration", label: "Cycle", type: "range", min: 1.2, max: 6, step: 0.1, default: 3.2, unit: "s" },
    { name: "snap", label: "Snap", type: "range", min: 0, max: 100, default: 50 },
    { name: "ghost", label: "Afterimage", type: "boolean", default: true },
  ],
};

export default function Demo({ size, duration, snap, ghost }: { size: number; duration: number; snap: number; ghost: boolean }) {
  return (
    <div className="flex flex-col items-center gap-5">
      <MorphLoader size={size} duration={duration} snap={snap} ghost={ghost} label="Preparing your workspace" />
      <div className="text-center">
        <p className="text-sm font-medium">Preparing your workspace</p>
        <p className="text-xs text-muted-foreground">This only happens once.</p>
      </div>
    </div>
  );
}
