import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import type { BlockMeta } from "@/gallery/types";
import { JellyTabs } from "@/blocks/jelly-tabs";

export const meta: BlockMeta = {
  slug: "jelly-tabs",
  title: "Jelly tabs",
  category: "Navigation & layout",
  interaction: "Press",
  description: "Segmented tabs whose highlight slides over and wobbles like jelly, stretching more the further it travels. Arrow keys move between tabs.",
  controls: [
    { name: "wobble", label: "Wobble", type: "range", min: 0, max: 100, default: 60 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 14, unit: "px" },
  ],
};

const COPY: Record<string, string> = {
  overview: "12 projects shipped this quarter, 3 in review.",
  activity: "Maya merged “Checkout redesign” 4 minutes ago.",
  billing: "Next invoice: $1,240.00 on January 1.",
  team: "8 members · 2 pending invitations.",
};

export default function Demo({ wobble, bounce, corner }: { wobble: number; bounce: number; corner: number }) {
  const [tab, setTab] = useState("overview");
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <JellyTabs value={tab} onChange={setTab} wobble={wobble} bounce={bounce} corner={corner} />
      <div role="tabpanel" className="relative h-10 w-full text-center text-sm text-muted-foreground">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={tab}
            initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
            transition={{ duration: 0.22 }}
          >
            {COPY[tab]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
