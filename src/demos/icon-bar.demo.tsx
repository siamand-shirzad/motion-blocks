import { useState } from "react";
import { Bell, House, Search, User } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { IconBar } from "@/blocks/icon-bar";

export const meta: BlockMeta = {
  slug: "icon-bar",
  title: "Icon bar",
  category: "Navigation & layout",
  interaction: "Select",
  description: "A tab bar of icons where the chosen tab stretches into a pill with its label; the pill slides between tabs and badges pop.",
  controls: [
    { name: "tone", label: "Pill", type: "select", options: ["soft", "solid"], default: "soft" },
    { name: "labels", label: "Labels", type: "select", options: ["active", "never"], default: "active" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ tone, labels, bounce }: { tone: string; labels: string; bounce: number }) {
  const [tab, setTab] = useState("home");
  const [unread, setUnread] = useState(3);
  const items = [
    { id: "home", label: "Home", icon: House },
    { id: "search", label: "Search", icon: Search },
    { id: "inbox", label: "Inbox", icon: Bell, badge: unread },
    { id: "profile", label: "Profile", icon: User },
  ];
  return (
    <div className="flex flex-col items-center gap-3">
      <IconBar
        label="Main"
        items={items}
        value={tab}
        onChange={(id) => {
          setTab(id);
          if (id === "inbox") setUnread(0);
        }}
        tone={tone as "soft" | "solid"}
        labels={labels as "active" | "never"}
        bounce={bounce}
      />
      <button type="button" onClick={() => setUnread((n) => n + 1)} className="h-10 rounded-full px-3 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        Simulate a new notification
      </button>
    </div>
  );
}
