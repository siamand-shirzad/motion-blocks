import { useEffect, useRef, useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { NotificationBell, sampleNotices, type Notice } from "@/blocks/notification-bell";

export const meta: BlockMeta = {
  slug: "notification-bell",
  title: "Notification bell",
  category: "App components",
  interaction: "Press",
  description: "A header bell with an unread badge and a popover inbox. New arrivals ring the bell; items mark read on press and can be dismissed.",
  controls: [
    { name: "live", label: "Simulate arrivals", type: "boolean", default: true },
    { name: "ring", label: "Ring", type: "boolean", default: true },
    { name: "dotOnly", label: "Dot only", type: "boolean", default: false },
    { name: "bounce", label: "Badge bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

const INCOMING: Omit<Notice, "id" | "at">[] = [
  { kind: "payment", title: "Payment received from Atlas Drywall", body: "$860.00 settles INV-2046" },
  { kind: "delivery", title: "Truck from Gulf Gypsum is at gate 2", body: "160 boards to receive" },
  { kind: "mention", title: "Daniel replied on PO-0458", body: "“Bill matched, ready to pay.”" },
  { kind: "stock", title: "Ceiling tile 60×60 is running low", body: "18 boxes left" },
];

export default function Demo({ live, ring, dotOnly, bounce }: { live: boolean; ring: boolean; dotOnly: boolean; bounce: number }) {
  const [notices, setNotices] = useState<Notice[]>(() => sampleNotices());
  const next = useRef(0);
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => {
      const n = INCOMING[next.current % INCOMING.length];
      next.current += 1;
      setNotices((list) => [{ ...n, id: `live-${next.current}-${Date.now()}`, at: Date.now() }, ...list].slice(0, 12));
    }, 7000);
    return () => window.clearInterval(t);
  }, [live]);

  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-2 shadow-card">
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">RH</span>
      <span className="text-sm font-medium">Operations</span>
      <NotificationBell value={notices} onChange={setNotices} ring={ring} dotOnly={dotOnly} bounce={bounce} className="ms-6" />
    </div>
  );
}
