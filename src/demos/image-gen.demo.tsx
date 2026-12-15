import type { BlockMeta } from "@/gallery/types";
import { ImageGen } from "@/blocks/image-gen";

export const meta: BlockMeta = {
  slug: "image-gen",
  title: "Image gen",
  category: "Media & players",
  interaction: "Press",
  description: "The generate moment of an AI image tool: press Generate and coloured noise in big blocks settles step by step into a picture drawn from the prompt.",
  controls: [
    { name: "steps", label: "Steps", type: "range", min: 8, max: 60, default: 28 },
    { name: "grain", label: "Grain", type: "range", min: 0, max: 100, default: 70 },
    { name: "pixelate", label: "Pixelate", type: "boolean", default: true },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 14, unit: "px" },
  ],
};

export default function Demo({ steps, grain, pixelate, corner }: { steps: number; grain: number; pixelate: boolean; corner: number }) {
  return <ImageGen defaultPrompt="Misty lagoon at dawn, pastel" steps={steps} grain={grain} pixelate={pixelate} corner={corner} />;
}
