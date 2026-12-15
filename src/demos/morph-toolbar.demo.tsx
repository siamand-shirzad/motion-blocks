import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { MorphToolbar, TOOLBAR_FONTS, type ToolbarState } from "@/blocks/morph-toolbar";

export const meta: BlockMeta = {
  slug: "morph-toolbar",
  title: "Morph toolbar",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A compact text toolbar whose buttons reshape the bar into their own panels (font, colour, alignment, link) and fold back when you're done.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
    { name: "corner", label: "Corner", type: "range", min: 6, max: 28, default: 16, unit: "px" },
    { name: "labels", label: "Labels", type: "boolean", default: false },
  ],
};

export default function Demo({ bounce, corner, labels }: { bounce: number; corner: number; labels: boolean }) {
  const [style, setStyle] = useState<ToolbarState>({ font: "serif", color: "var(--foreground)", align: "start", link: "" });
  return (
    <div className="flex w-72 flex-col items-center gap-4">
      <p
        className="w-full text-lg leading-snug transition-[color] duration-200"
        style={{ fontFamily: TOOLBAR_FONTS[style.font].family, color: style.color, textAlign: style.align }}
      >
        {style.link ? (
          <a href={style.link} className="underline decoration-2 underline-offset-4" onClick={(e) => e.preventDefault()}>
            Good tools disappear
          </a>
        ) : (
          "Good tools disappear"
        )}{" "}
        into the work they help you do.
      </p>
      <MorphToolbar value={style} onChange={setStyle} bounce={bounce} corner={corner} labels={labels} />
    </div>
  );
}
