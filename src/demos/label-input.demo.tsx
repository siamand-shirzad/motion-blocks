import type { BlockMeta } from "@/gallery/types";
import { FloatingLabelInput } from "@/blocks/label-input";

export const meta: BlockMeta = {
  slug: "label-input",
  title: "Floating label",
  category: "Inputs & controls",
  interaction: "Type",
  description: "A text field whose label rests inside it and springs up onto the edge when you focus or type. Outline notches the border; filled draws its underline out from where you clicked.",
  controls: [
    { name: "variant", label: "Variant", type: "select", options: ["outline", "filled"], default: "outline" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "counter", label: "Counter", type: "boolean", default: true },
  ],
};

export default function Demo({ variant, bounce, counter }: { variant: string; bounce: number; counter: boolean }) {
  const v = variant === "filled" ? "filled" : "outline";
  return (
    <div className="flex w-full max-w-xs flex-col gap-4">
      <FloatingLabelInput label="Full name" autoComplete="name" defaultValue="Maya Chen" variant={v} bounce={bounce} />
      <FloatingLabelInput label="Short bio" variant={v} bounce={bounce} counter={counter} maxLength={60} hint="Shown on your public profile" />
    </div>
  );
}
