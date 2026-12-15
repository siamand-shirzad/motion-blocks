import { useRef, useState } from "react";
import { CircleAlert, FileText, PackageCheck, Truck, UserPlus, Wallet } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { NotificationDropdown, type NotificationItem } from "@/blocks/notification-dropdown";

export const meta: BlockMeta = {
  slug: "notification-dropdown",
  title: "Notification dropdown",
  category: "App components",
  interaction: "Press",
  description: "A header bell with an animated unread badge and a grouped notification panel: mark one or all read, dismiss, filter to unread. Use the button to simulate a new arrival.",
  controls: [
    { name: "size", label: "Bell size", type: "range", min: 36, max: 56, default: 44, unit: "px" },
    { name: "align", label: "Panel aligns to", type: "select", options: ["end", "start"], default: "end" },
  ],
};

const SEED: NotificationItem[] = [
  { id: "1", title: "Invoice 4821 was paid", body: "Westbrook Builders settled $12,480.00 by bank transfer.", icon: Wallet, ago: 6 },
  { id: "2", title: "Goods issue ready to check", body: "Harbor Lofts, 14 lines. Waiting for the warehouse.", icon: PackageCheck, ago: 42 },
  { id: "3", title: "Low stock: 12.5 mm board", body: "Only 38 sheets left, reorder level is 100.", icon: CircleAlert, ago: 190, read: true },
  { id: "4", title: "Maya joined Sales", icon: UserPlus, ago: 1700 },
  { id: "5", title: "Proforma 1093 expires tomorrow", body: "Linden Street renovation, sent 6 days ago.", icon: FileText, ago: 1800, read: true },
  { id: "6", title: "Truck booked for Friday", icon: Truck, ago: 4000, read: true },
];

const INCOMING: Omit<NotificationItem, "id" | "ago">[] = [
  { title: "New order from Northline Metals", body: "42 lines, total $8,930.00", icon: PackageCheck },
  { title: "Cheque 2290 is due today", body: "Collect from Harbor Lofts.", icon: Wallet },
  { title: "Comment on proforma 1101", body: "Jonas: can we hold the price until Monday?", icon: FileText },
];

export default function Demo({ size, align }: { size: number; align: "start" | "end" }) {
  const [items, setItems] = useState(SEED);
  const n = useRef(0);
  return (
    <div className="flex min-h-[26rem] w-full max-w-sm flex-col items-end gap-4">
      <div className="flex w-full items-center justify-between">
        <button
          type="button"
          onClick={() => {
            const base = INCOMING[n.current++ % INCOMING.length];
            setItems((l) => [{ ...base, id: `n${Date.now()}`, ago: 0 }, ...l]);
          }}
          className="h-10 rounded-lg border px-3 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Simulate new
        </button>
        <NotificationDropdown items={items} onItemsChange={setItems} size={size} align={align} />
      </div>
    </div>
  );
}
