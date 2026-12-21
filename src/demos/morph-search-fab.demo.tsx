import type { BlockMeta } from "@/gallery/types";
import { MorphSearchFab } from "@/blocks/morph-search-fab";

export const meta: BlockMeta = {
  slug: "morph-search-fab",
  title: "Morph search FAB",
  category: "steppers-morphing",
  section: "Morph",
  interaction: "Type",
  tags: ["search", "fab", "expand", "command", "layout"],
  description: "A floating search button that morphs into an expandable search capsule with inline suggestions on one shared spring.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 28 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 32, default: 24, unit: "px" },
    { name: "showSuggestions", label: "Suggestions", type: "boolean", default: true },
  ],
};

export default function Demo({ bounce, corner, showSuggestions }: { bounce: number; corner: number; showSuggestions: boolean }) {
  return <MorphSearchFab bounce={bounce} corner={corner} showSuggestions={showSuggestions} />;
}
