import type { BlockMeta } from "@/gallery/types";
import { Odds } from "@/blocks/odds";

export const meta: BlockMeta = {
  slug: "odds",
  title: "Odds",
  category: "Data & charts",
  interaction: "Press",
  description: "A match card whose three prices drift live, sliding and flashing as they move. Press a price to pick it and a summary springs open.",
  controls: [
    { name: "drift", label: "Market drift", type: "range", min: 0, max: 100, default: 50 },
    { name: "flash", label: "Flash changes", type: "boolean", default: true },
    { name: "stake", label: "Stake", type: "range", min: 10, max: 500, step: 10, default: 100, unit: "pts" },
  ],
};

export default function Demo({ drift, flash, stake }: { drift: number; flash: boolean; stake: number }) {
  return <Odds drift={drift} flash={flash} stake={stake} />;
}
