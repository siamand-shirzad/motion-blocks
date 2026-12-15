import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { TabBar } from "@/blocks/tab-bar";

export const meta: BlockMeta = {
  slug: "tab-bar",
  title: "Tab bar",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A floating bottom tab bar for phones. The active tab's pill slides across and unfolds its label, and the icon hops when pressed.",
  controls: [
    { name: "showLabels", label: "Show labels", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "corner", label: "Corner", type: "range", min: 8, max: 28, default: 26, unit: "px" },
  ],
};

const TITLES: Record<string, string> = {
  home: "Good morning, Alex",
  explore: "Trending near you",
  inbox: "3 new messages",
  alerts: "You're all caught up",
  profile: "Alex Morgan",
};

export default function Demo({ showLabels, bounce, corner }: { showLabels: boolean; bounce: number; corner: number }) {
  const [tab, setTab] = useState("home");
  return (
    <div className="flex flex-col items-center gap-5">
      <p className="text-sm font-medium text-muted-foreground" aria-live="polite">{TITLES[tab]}</p>
      <TabBar value={tab} onChange={setTab} showLabels={showLabels} bounce={bounce} corner={corner} />
    </div>
  );
}
