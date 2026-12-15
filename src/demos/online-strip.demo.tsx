import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { OnlineStrip, type Colleague } from "@/blocks/online-strip";

export const meta: BlockMeta = {
  slug: "online-strip",
  title: "Online strip",
  category: "App components",
  interaction: "Hover",
  description: "Colleagues who are online as overlapping avatars with presence dots. Hover one for a card with role, local time and a message button.",
  controls: [
    { name: "max", label: "Visible avatars", type: "range", min: 2, max: 8, default: 5 },
    { name: "size", label: "Avatar size", type: "range", min: 32, max: 56, default: 40, unit: "px" },
  ],
};

const PEOPLE: Colleague[] = [
  { id: "mk", name: "Maya Kline", role: "Warehouse lead", presence: "online", timeZone: "America/Chicago", note: "Dock 2 until noon" },
  { id: "jr", name: "Jonas Reyes", role: "Account manager", presence: "online", timeZone: "America/New_York" },
  { id: "pb", name: "Priya Bhatt", role: "Estimator", presence: "busy", timeZone: "Asia/Kolkata", note: "On a call" },
  { id: "al", name: "Amira Lund", role: "Buyer", presence: "online", timeZone: "Europe/Stockholm" },
  { id: "ns", name: "Noah Sato", role: "Designer", presence: "away", timeZone: "Asia/Tokyo" },
  { id: "tw", name: "Tess Wolfe", role: "Developer", presence: "online", timeZone: "Europe/London" },
  { id: "ic", name: "Ines Costa", role: "Accounts", presence: "away", timeZone: "Europe/Lisbon" },
];

export default function Demo({ max, size }: { max: number; size: number }) {
  const [last, setLast] = useState<string | null>(null);
  return (
    <div className="flex min-h-48 flex-col items-center justify-end gap-6 pb-4 pt-24">
      <OnlineStrip people={PEOPLE} max={max} size={size} onMessage={(p) => setLast(p.name)} />
      <p className="h-4 text-xs text-muted-foreground">{last ? `Opening a chat with ${last}` : "Hover an avatar"}</p>
    </div>
  );
}
