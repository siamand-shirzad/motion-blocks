import type { BlockMeta } from "@/gallery/types";
import { AiFinetuneInspector } from "@/blocks/ai-finetune-inspector";

export const meta: BlockMeta = {
  slug: "ai-finetune-inspector",
  title: "AI fine-tune inspector",
  category: "ai-interfaces",
  interaction: "Drag",
  description: "Press the button and an agent moves the inspector sliders on its own while the preview card reshapes. Drag any slider to take over.",
  controls: [
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 600, default: 220, unit: "ms" },
    { name: "stiffness", label: "Stiffness", type: "range", min: 40, max: 300, default: 90 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ stagger, stiffness, corner, sound }: { stagger: number; stiffness: number; corner: number; sound: boolean }) {
  return <AiFinetuneInspector stagger={stagger} stiffness={stiffness} corner={corner} sound={sound} />;
}
