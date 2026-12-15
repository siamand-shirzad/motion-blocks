import type { BlockMeta } from "@/gallery/types";
import { Tape } from "@/blocks/tape";

export const meta: BlockMeta = {
  slug: "tape",
  title: "Tape measure",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A pocket tape measure: pull the hook to extend the blade and read the length, let go and it snaps home unless the lock is on.",
  controls: [
    { name: "unit", label: "Unit", type: "select", options: ["cm", "in"], default: "cm" },
    { name: "snap", label: "Snap", type: "range", min: 0, max: 100, default: 55 },
    { name: "locked", label: "Start locked", type: "boolean", default: false },
  ],
};

export default function Demo({ unit, snap, locked }: { unit: "cm" | "in"; snap: number; locked: boolean }) {
  return <Tape key={String(locked)} unit={unit} snap={snap} defaultLocked={locked} />;
}
