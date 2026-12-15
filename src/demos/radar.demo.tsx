import type { BlockMeta } from "@/gallery/types";
import { Radar } from "@/blocks/radar";

export const meta: BlockMeta = {
  slug: "radar",
  title: "Radar",
  category: "Data & charts",
  interaction: "Drag",
  description: "An editable radar chart. Drag any handle along its spoke, or focus it and use the arrow keys, to reshape the profile against a reference.",
  controls: [
    { name: "rings", label: "Rings", type: "range", min: 2, max: 8, default: 4 },
    { name: "step", label: "Snap step", type: "range", min: 1, max: 25, default: 1 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "showReference", label: "Team average", type: "boolean", default: true },
  ],
};

export default function Demo({ rings, step, bounce, showReference }: { rings: number; step: number; bounce: number; showReference: boolean }) {
  return (
    <div className="flex w-full flex-col items-center gap-1">
      <Radar rings={rings} step={step} bounce={bounce} showReference={showReference} size={230} />
      <div className="flex gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />You</span>
        {showReference && <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-2" />Team average</span>}
      </div>
    </div>
  );
}
