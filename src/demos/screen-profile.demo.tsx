import type { BlockMeta } from "@/gallery/types";
import { ScreenProfile } from "@/blocks/screen-profile";

export const meta: BlockMeta = {
  slug: "screen-profile",
  title: "Profile",
  category: "App screens",
  interaction: "Press",
  layout: "screen",
  description: "A profile page with a cover, a follow button that rolls the count, springing tabs, a contribution heatmap, a filterable activity timeline and starrable projects.",
  controls: [
    { name: "coverHeight", label: "Cover height", type: "range", min: 80, max: 220, step: 4, default: 144, unit: "px" },
    { name: "tab", label: "Start tab", type: "select", options: ["Overview", "Activity", "Projects"], default: "Overview" },
  ],
};

export default function Demo({ coverHeight, tab }: { coverHeight: number; tab: "Overview" | "Activity" | "Projects" }) {
  return <ScreenProfile key={tab} coverHeight={coverHeight} tab={tab} />;
}
