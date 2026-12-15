import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { FormatBar, formatShortcut, type FormatState } from "@/blocks/format-bar";

export const meta: BlockMeta = {
  slug: "format-bar",
  title: "Format bar",
  category: "Inputs & controls",
  interaction: "Press",
  description: "Text-editor formatting toggles that press in like keys; a tinted chip swells out when a style is on, and Clear switches them off in a cascade.",
  controls: [
    { name: "density", label: "Density", type: "select", options: ["comfortable", "compact"], default: "comfortable" },
    { name: "showLink", label: "Link button", type: "boolean", default: false },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ density, showLink, bounce }: { density: string; showLink: boolean; bounce: number }) {
  const [fmt, setFmt] = useState<FormatState>({ styles: ["bold"], align: "start" });
  const has = (s: FormatState["styles"][number]) => fmt.styles.includes(s);
  const toggle = (s: FormatState["styles"][number]) => setFmt((f) => ({ ...f, styles: f.styles.includes(s) ? f.styles.filter((x) => x !== s) : [...f.styles, s] }));
  return (
    <div className="flex w-full max-w-80 flex-col items-center gap-3">
      <FormatBar value={fmt} onChange={setFmt} density={density as "compact" | "comfortable"} showLink={showLink} bounce={bounce} />
      <p
        tabIndex={0}
        aria-label="Preview text"
        onKeyDown={(e) => formatShortcut(e, toggle)}
        className={[
          "w-full rounded-xl border border-dashed p-3 text-sm transition-all focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          fmt.align === "center" ? "text-center" : fmt.align === "end" ? "text-end" : "text-start",
          has("bold") && "font-semibold",
          has("italic") && "italic",
          has("underline") && "underline underline-offset-2",
          has("strike") && "line-through",
          has("code") && "font-mono text-[13px]",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        Ship the onboarding checklist before Friday's review.
      </p>
    </div>
  );
}
