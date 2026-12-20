import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Archive, Pin, RotateCcw, Trash } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { SwipeRow } from "@/blocks/swipe-row";

export const meta: BlockMeta = {
  slug: "swipe-row",
  title: "Swipe row",
  category: "app-components",
  interaction: "Swipe",
  description: "A list row that slides to reveal actions on either side. A long swipe fires the first action; arrow keys open the row from the keyboard.",
  controls: [
    { name: "fullSwipe", label: "Full swipe", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 20 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 14, unit: "px" },
  ],
};

const INITIAL = [
  { id: "a", initials: "NB", name: "Northwind Builders", text: "Invoice INV-2041 · $12,480.00 due Friday" },
  { id: "b", initials: "HI", name: "Harbor Interiors", text: "Asked for 40 more gypsum boards" },
  { id: "c", initials: "AD", name: "Atlas Drywall Co.", text: "Payment received · $3,215.50" },
];

export default function Demo({ fullSwipe, bounce, corner }: { fullSwipe: boolean; bounce: number; corner: number }) {
  const [rows, setRows] = useState(INITIAL);
  const [pinned, setPinned] = useState<string[]>([]);
  const remove = (id: string) => setRows((r) => r.filter((x) => x.id !== id));
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <AnimatePresence initial={false}>
        {rows.map((r) => (
          <motion.div key={r.id} layout exit={{ opacity: 0, height: 0, marginBottom: -8 }} transition={{ type: "spring", stiffness: 500, damping: 40 }}>
            <SwipeRow
              label={`${r.name}: ${r.text}`}
              fullSwipe={fullSwipe}
              bounce={bounce}
              corner={corner}
              className="shadow-card"
              leading={[{ id: "pin", label: pinned.includes(r.id) ? "Unpin" : "Pin", icon: <Pin />, tone: "warning", onAction: () => setPinned((p) => (p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id])) }]}
              trailing={[
                { id: "delete", label: "Delete", icon: <Trash />, tone: "danger", onAction: () => remove(r.id) },
                { id: "archive", label: "Archive", icon: <Archive />, tone: "primary", onAction: () => remove(r.id) },
              ]}
            >
              <div className="flex items-center gap-3 border px-3.5 py-3" style={{ borderRadius: corner }}>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{r.initials}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    {r.name}
                    {pinned.includes(r.id) && <Pin className="size-3 fill-current text-warning" aria-label="Pinned" />}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{r.text}</p>
                </div>
              </div>
            </SwipeRow>
          </motion.div>
        ))}
      </AnimatePresence>
      {rows.length < INITIAL.length && (
        <button type="button" onClick={() => setRows(INITIAL)} className="mx-auto mt-1 inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <RotateCcw className="size-3.5" /> Restore rows
        </button>
      )}
    </div>
  );
}
