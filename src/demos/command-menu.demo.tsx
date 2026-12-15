import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import type { BlockMeta } from "@/gallery/types";
import { CommandMenu } from "@/blocks/command-menu";

export const meta: BlockMeta = {
  slug: "command-menu",
  title: "Command menu",
  category: "App components",
  interaction: "Type",
  description: "A ⌘K palette with fuzzy search across pages, actions, customers and documents. The highlight glides between results; Escape or the backdrop closes it.",
  controls: [
    { name: "showRecent", label: "Recent", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
    { name: "placeholder", label: "Placeholder", type: "text", default: "Search pages, actions, customers…" },
  ],
};

export default function Demo({ showRecent, bounce, placeholder }: { showRecent: boolean; bounce: number; placeholder: string }) {
  const [ran, setRan] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-center gap-3">
      {/* contained: the palette fills this preview rather than the whole page; ⌘K works page-wide. */}
      <CommandMenu contained showRecent={showRecent} bounce={bounce} placeholder={placeholder} onRun={(item) => setRan(item.label)} />
      <div className="h-5 text-xs text-muted-foreground" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.p key={ran ?? "hint"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
            {ran ? <>Ran <span className="font-medium text-foreground">{ran}</span></> : "Try “inv” or “nw b”"}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
