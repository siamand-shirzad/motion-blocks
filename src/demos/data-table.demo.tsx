import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Copy, Download, Eye } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { DataTable, type Order } from "@/blocks/data-table";

export const meta: BlockMeta = {
  slug: "data-table",
  title: "Data table",
  category: "app-components",
  interaction: "Press",
  layout: "wide",
  description:
    "A typed table with search, facet filters, sortable headers, column visibility, row selection with bulk actions, row menus, pagination and density. It becomes a card list in narrow containers.",
  controls: [
    { name: "density", label: "Density", type: "select", options: ["comfortable", "compact"], default: "compact" },
    { name: "selectable", label: "Selectable", type: "boolean", default: true },
    { name: "loading", label: "Loading", type: "boolean", default: false },
    { name: "stagger", label: "Row stagger", type: "range", min: 0, max: 80, default: 24, unit: "ms" },
  ],
};

export default function Demo({ density, selectable, loading, stagger }: { density: "comfortable" | "compact"; selectable: boolean; loading: boolean; stagger: number }) {
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 1800);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div className="relative flex h-full w-full flex-col">
      <DataTable<Order>
        density={density}
        selectable={selectable}
        loading={loading}
        stagger={stagger}
        defaultPageSize={10}
        onRowClick={(o) => say(`Opened ${o.id}`)}
        rowActions={[
          { label: "Open", icon: <Eye />, onSelect: (o) => say(`Opened ${o.id}`) },
          { label: "Duplicate", icon: <Copy />, onSelect: (o) => say(`Copied ${o.id} to a new draft`) },
          { label: "Cancel order", icon: <Ban />, destructive: true, onSelect: (o) => say(`${o.id} cancelled`) },
        ]}
        bulkActions={[{ label: "Export CSV", icon: <Download />, onSelect: (rows) => say(`Exported ${rows.length} orders`) }]}
        className="min-h-0 flex-1"
      />
      <AnimatePresence>
        {toast && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="pointer-events-none absolute end-0 top-12 z-30 rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background shadow-raised"
          >
            {toast}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
