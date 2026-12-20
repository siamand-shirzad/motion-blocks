import type { BlockMeta } from "@/gallery/types";
import { AiSidebarNav } from "@/blocks/ai-sidebar-nav";

export const meta: BlockMeta = {
  slug: "ai-sidebar-nav",
  title: "AI sidebar nav",
  category: "ai-interfaces",
  interaction: "Hover",
  description: "A collapsible sidebar with a highlight that glides between rows, nested groups and an icon-only rail with tooltips. Fully keyboard operable.",
  controls: [
    { name: "stiffness", label: "Glide stiffness", type: "range", min: 200, max: 900, default: 520 },
    { name: "width", label: "Width", type: "range", min: 192, max: 288, default: 224, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ stiffness, width, corner, sound }: { stiffness: number; width: number; corner: number; sound: boolean }) {
  return (
    <div className="flex min-h-[22rem] items-start justify-start">
      <AiSidebarNav stiffness={stiffness} width={width} corner={corner} sound={sound} />
    </div>
  );
}
