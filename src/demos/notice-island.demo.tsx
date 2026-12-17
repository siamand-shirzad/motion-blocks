import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { NoticeIsland, type IslandNotice } from "@/blocks/notice-island";

export const meta: BlockMeta = {
  slug: "notice-island",
  title: "Notice island",
  category: "Feedback & status",
  interaction: "Press",
  description: "Notifications settle into a pill. Press it to swell the newest one into a card; Dismiss reveals the next, and a count shows how many are waiting.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 32 },
    { name: "corner", label: "Open corner", type: "range", min: 16, max: 40, default: 28, unit: "px" },
  ],
};

const SCRIPT: Omit<IslandNotice, "id">[] = [
  { app: "Payments", title: "Atlas paid INV-2046", body: "$860.00 landed by transfer. The invoice is marked paid." },
  { app: "Warehouse", title: "Truck at gate 2", body: "Gulf Gypsum, 160 boards. Receive them before the next slot." },
  { app: "Stock", title: "Ceiling tile is low", body: "18 boxes of 60×60 left. Reorder level is 40." },
];

export default function Demo({ bounce, corner }: { bounce: number; corner: number }) {
  const [notices, setNotices] = useState<IslandNotice[]>([]);
  const [n, setN] = useState(0);
  const [opened, setOpened] = useState("");
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-6">
      <NoticeIsland
        notices={notices}
        bounce={bounce}
        corner={corner}
        onDismiss={(id) => setNotices((list) => list.filter((item) => item.id !== id))}
        onOpen={(notice) => setOpened(notice.title)}
      />
      <button
        type="button"
        onClick={() => {
          const next = SCRIPT[n % SCRIPT.length]!;
          setNotices((list) => [{ ...next, id: `${n}-${next.app}` }, ...list]);
          setN((v) => v + 1);
        }}
        className="h-9 rounded-full border bg-card px-3 text-xs font-medium shadow-card hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        Deliver a notice
      </button>
      {opened && <p className="text-xs text-muted-foreground">Opened · {opened}</p>}
    </div>
  );
}
