import type { BlockMeta } from "@/gallery/types";
import { TextBlur } from "@/blocks/text-blur";

export const meta: BlockMeta = {
  slug: "text-blur",
  title: "Text blur",
  category: "Text & effects",
  interaction: "Press",
  description: "A status line that pulls focus: press it and the text dissolves into blur while the next step resolves sharp, letter by letter.",
  controls: [
    { name: "blur", label: "Blur", type: "range", min: 2, max: 24, default: 10, unit: "px" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 60, default: 22, unit: "ms" },
    { name: "duration", label: "Duration", type: "range", min: 150, max: 1200, step: 10, default: 520, unit: "ms" },
  ],
};

export default function Demo({ blur, stagger, duration }: { blur: number; stagger: number; duration: number }) {
  return (
    <div className="flex w-[20rem] max-w-full flex-col gap-2">
      <TextBlur blur={blur} stagger={stagger} duration={duration} />
      <p className="text-center text-xs text-muted-foreground">Press for the next step</p>
    </div>
  );
}
