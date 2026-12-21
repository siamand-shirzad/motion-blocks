import type { BlockMeta } from "@/gallery/types";
import { MorphInlineField } from "@/blocks/morph-inline-field";

export const meta: BlockMeta = {
  slug: "morph-inline-field",
  title: "Morph inline field",
  category: "steppers-morphing",
  section: "Morph",
  interaction: "Type",
  tags: ["inline", "edit", "form", "morph", "validation"],
  description: "A read-only row that reshapes into an editable field with inline validation, Save and Cancel on the same surface.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 24 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  return <MorphInlineField bounce={bounce} corner={corner} />;
}
