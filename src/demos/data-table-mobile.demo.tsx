import { useState } from "react";
import { CircleCheck, RotateCcw, Send, Trash } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { DataTableMobile, SAMPLE_INVOICES, type Invoice } from "@/blocks/data-table-mobile";

export const meta: BlockMeta = {
  slug: "data-table-mobile",
  title: "Data table (mobile)",
  category: "App components",
  interaction: "Swipe",
  description: "The phone layout of a data table: cards grouped under sticky headers. Swipe a card for its actions, swipe all the way to fire the first one, tap to expand it.",
  controls: [
    { name: "fullSwipe", label: "Full swipe", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 100, default: 35, unit: "ms" },
  ],
};

export default function Demo({ fullSwipe, bounce, stagger }: { fullSwipe: boolean; bounce: number; stagger: number }) {
  const [rows, setRows] = useState<Invoice[]>(SAMPLE_INVOICES);
  const update = (id: string, patch: Partial<Invoice>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="relative flex h-full max-h-[24rem] w-full max-w-sm flex-col">
      <DataTableMobile<Invoice>
        rows={rows}
        fullSwipe={fullSwipe}
        bounce={bounce}
        stagger={stagger}
        className="min-h-0 flex-1"
        leading={(r) => (r.status === "Paid" ? [] : [{ id: "paid", label: "Paid", icon: <CircleCheck />, tone: "success", onAction: () => update(r.id, { status: "Paid" }) }])}
        trailing={(r) => [
          { id: "delete", label: "Delete", icon: <Trash />, tone: "danger", onAction: () => setRows((all) => all.filter((x) => x.id !== r.id)) },
          { id: "send", label: "Send", icon: <Send />, tone: "primary", onAction: () => {} },
        ]}
      />
      {rows.length < SAMPLE_INVOICES.length && (
        <button type="button" onClick={() => setRows(SAMPLE_INVOICES)} className="absolute bottom-3 start-1/2 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-xs font-medium text-background shadow-raised rtl:translate-x-1/2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <RotateCcw className="size-3.5" /> Restore
        </button>
      )}
    </div>
  );
}
