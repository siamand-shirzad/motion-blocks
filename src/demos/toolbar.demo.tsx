import { useState } from "react";
import { Frame, Hand, MessageSquare, MousePointer2, PenTool, Shapes, Type } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Toolbar } from "@/blocks/toolbar";

export const meta: BlockMeta = {
  slug: "toolbar",
  title: "Toolbar",
  category: "Navigation & layout",
  interaction: "Select",
  description: "A design-app tool palette: a raised tile slides under the chosen tool, a tooltip glides between tools, and single-key shortcuts pick tools.",
  controls: [
    { name: "orientation", label: "Orientation", type: "select", options: ["horizontal", "vertical"], default: "horizontal" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "globalShortcuts", label: "Page-wide shortcuts", type: "boolean", default: false },
  ],
};

const tools = [
  { id: "move", label: "Move", icon: MousePointer2, shortcut: "V" },
  { id: "hand", label: "Hand", icon: Hand, shortcut: "H" },
  { id: "frame", label: "Frame", icon: Frame, shortcut: "F", group: 1 },
  { id: "shape", label: "Shapes", icon: Shapes, shortcut: "R", group: 1 },
  { id: "pen", label: "Pen", icon: PenTool, shortcut: "P", group: 1 },
  { id: "text", label: "Text", icon: Type, shortcut: "T", group: 1 },
  { id: "comment", label: "Comment", icon: MessageSquare, shortcut: "C", group: 2 },
];

export default function Demo({ orientation, bounce, globalShortcuts }: { orientation: string; bounce: number; globalShortcuts: boolean }) {
  const [tool, setTool] = useState("move");
  const name = tools.find((t) => t.id === tool)?.label;
  return (
    <div className="flex flex-col items-center gap-4 pt-8">
      <Toolbar
        label="Canvas tools"
        tools={tools}
        value={tool}
        onChange={setTool}
        orientation={orientation as "horizontal" | "vertical"}
        bounce={bounce}
        globalShortcuts={globalShortcuts}
      />
      <p className="text-xs text-muted-foreground">
        Active tool: <span className="font-medium text-foreground">{name}</span> · try the letter keys
      </p>
    </div>
  );
}
