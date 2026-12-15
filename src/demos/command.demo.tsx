import { useState } from "react";
import { Bell, CreditCard, FilePlus, House, Keyboard, LogOut, Moon, Settings, UserPlus, Users } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Command } from "@/blocks/command";

export const meta: BlockMeta = {
  slug: "command",
  title: "Command",
  category: "Navigation & layout",
  interaction: "Type",
  description: "An inline command palette: rows fold away as you type, the typed letters light up in each match, the highlight slides between rows and Enter runs a command.",
  controls: [
    { name: "maxVisible", label: "Visible rows", type: "range", min: 2, max: 7, default: 3 },
    { name: "fuzzy", label: "Fuzzy match", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
  ],
};

export default function Demo({ maxVisible, fuzzy, bounce }: { maxVisible: number; fuzzy: boolean; bounce: number }) {
  const [dark, setDark] = useState(false);
  const items = [
    { id: "new-doc", label: "New document", group: "Suggestions", icon: FilePlus, shortcut: "⌘N" },
    { id: "invite", label: "Invite teammates", group: "Suggestions", icon: UserPlus, keywords: "share people" },
    { id: "theme", label: dark ? "Switch to light theme" : "Switch to dark theme", group: "Suggestions", icon: Moon, keywords: "appearance mode", onRun: () => setDark((d) => !d) },
    { id: "home", label: "Go to Home", group: "Navigation", icon: House, shortcut: "G H" },
    { id: "team", label: "Go to Team", group: "Navigation", icon: Users, shortcut: "G T" },
    { id: "billing", label: "Billing and invoices", group: "Settings", icon: CreditCard, keywords: "payment plan" },
    { id: "notifications", label: "Notification preferences", group: "Settings", icon: Bell },
    { id: "shortcuts", label: "Keyboard shortcuts", group: "Settings", icon: Keyboard, shortcut: "?" },
    { id: "settings", label: "Open settings", group: "Settings", icon: Settings, shortcut: "⌘," },
    { id: "logout", label: "Log out", group: "Account", icon: LogOut },
  ];
  return <Command items={items} maxVisible={maxVisible} fuzzy={fuzzy} bounce={bounce} />;
}
