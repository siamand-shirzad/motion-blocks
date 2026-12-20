import type { BlockMeta } from "@/gallery/types";
import { ShortcutRecorder } from "@/blocks/shortcut-recorder";

export const meta: BlockMeta = {
  slug: "shortcut-recorder",
  title: "Shortcut recorder",
  category: "app-components",
  interaction: "Type",
  description: "Record a custom keyboard shortcut with spring-in keycaps, conflict warnings against reserved bindings, preset chips, and one-click reset.",
  controls: [{ name: "actionLabel", label: "Action", type: "text", default: "Quick switch" }],
};

export default function Demo({ actionLabel }: { actionLabel: string }) {
  return <ShortcutRecorder actionLabel={actionLabel} />;
}
