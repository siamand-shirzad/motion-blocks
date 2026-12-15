import { useState } from "react";
import { FileText, FolderPlus, UserPlus, CalendarPlus } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { LiqCreate } from "@/blocks/liq-create";

export const meta: BlockMeta = {
  slug: "liq-create",
  title: "Liquid create",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A Create pill that pours itself into a menu: the surface stretches like liquid, drops run ahead and fuse back. Items can be links or actions.",
  controls: [
    { name: "goo", label: "Goo", type: "range", min: 0, max: 16, default: 9, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "align", label: "Grow from", type: "select", options: ["start", "end"], default: "start" },
  ],
};

export default function Demo({ goo, bounce, align }: { goo: number; bounce: number; align: string }) {
  const [last, setLast] = useState("Nothing yet");
  const items = [
    { label: "New document", description: "Blank page or template", icon: FileText, onSelect: () => setLast("New document") },
    { label: "New project", description: "Group docs and tasks", icon: FolderPlus, onSelect: () => setLast("New project") },
    { label: "Invite teammate", description: "Send an email invite", icon: UserPlus, onSelect: () => setLast("Invite teammate") },
    { label: "Schedule meeting", description: "Pick a time that works", icon: CalendarPlus, onSelect: () => setLast("Schedule meeting") },
  ];
  return (
    <div className="flex min-h-[15rem] w-64 flex-col gap-3" style={{ alignItems: align === "end" ? "flex-end" : "flex-start" }}>
      <LiqCreate items={items} goo={goo} bounce={bounce} align={align as "start" | "end"} />
      <p className="mt-auto text-xs text-muted-foreground">Last action: {last}</p>
    </div>
  );
}
