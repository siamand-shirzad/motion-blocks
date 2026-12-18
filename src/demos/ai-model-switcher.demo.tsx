import type { BlockMeta } from "@/gallery/types";
import { AIModelSwitcher } from "@/blocks/ai-model-switcher";

export const meta: BlockMeta = {
  slug: "ai-model-switcher",
  title: "AI model switcher",
  category: "AI interfaces",
  interaction: "Select",
  description: "Switch between fast, reasoning, and coding models from a compact navigation trigger with context limits, speed meters, and a reasoning-effort pill.",
  controls: [{ name: "defaultOpen", label: "Start open", type: "boolean", default: true }],
};

export default function Demo({ defaultOpen }: { defaultOpen: boolean }) {
  return <AIModelSwitcher key={String(defaultOpen)} defaultOpen={defaultOpen} />;
}
