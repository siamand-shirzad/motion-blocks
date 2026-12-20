import type { BlockMeta } from "@/gallery/types";
import { ScreenCommandSearch } from "@/blocks/screen-command-search";

export const meta: BlockMeta = {
  slug: "screen-command-search",
  title: "Command search",
  category: "app-screens",
  interaction: "Type",
  layout: "screen",
  description: "A full-screen command palette: type to filter actions, projects, docs and people, scope with chips, navigate with the keyboard and preview in a side pane or phone sheet.",
  controls: [
    { name: "initialQuery", label: "Start query", type: "text", default: "" },
    { name: "groupLimit", label: "Results per group", type: "range", min: 1, max: 6, step: 1, default: 3 },
  ],
};

export default function Demo({ initialQuery, groupLimit }: { initialQuery: string; groupLimit: number }) {
  return <ScreenCommandSearch key={initialQuery} initialQuery={initialQuery} groupLimit={groupLimit} />;
}
