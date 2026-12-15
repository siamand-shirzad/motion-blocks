import type { BlockMeta } from "@/gallery/types";
import { GooRecord } from "@/blocks/goo-record";

export const meta: BlockMeta = {
  slug: "goo-record",
  title: "Goo record",
  category: "Media & players",
  interaction: "Press",
  description: "A liquid record button: the red drop stretches into a timer pill and buds off droplets that melt back in, then draws back into a drop when you stop.",
  controls: [
    { name: "goo", label: "Goo", type: "range", min: 3, max: 8, default: 6 },
    { name: "droplets", label: "Droplets", type: "range", min: 0, max: 4, default: 3 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ goo, droplets, bounce }: { goo: number; droplets: number; bounce: number }) {
  return <GooRecord goo={goo} droplets={droplets} bounce={bounce} />;
}
