import type { BlockMeta } from "@/gallery/types";
import { AvatarGroup } from "@/blocks/avatar-group";

export const meta: BlockMeta = {
  slug: "avatar-group",
  title: "Avatar group",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "An overlapping stack of people that fans out on hover; the face under the pointer lifts and names itself, and the +N chip lists the rest.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 32, max: 56, default: 40, unit: "px" },
    { name: "overlap", label: "Overlap", type: "range", min: 0, max: 24, default: 12, unit: "px" },
    { name: "spread", label: "Spread", type: "range", min: 0, max: 16, default: 4, unit: "px" },
  ],
};

export default function Demo({ size, overlap, spread }: { size: number; overlap: number; spread: number }) {
  return (
    <div className="flex flex-col items-center gap-3 pt-12">
      <AvatarGroup size={size} overlap={overlap} spread={spread} />
      <p className="text-xs text-muted-foreground">8 people are editing “Q3 roadmap”</p>
    </div>
  );
}
