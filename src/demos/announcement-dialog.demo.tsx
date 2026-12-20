import { useState } from "react";
import { BellRing, ChartNoAxesCombined, ScanBarcode, Truck } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { AnnouncementDialog, type Highlight } from "@/blocks/announcement-dialog";

export const meta: BlockMeta = {
  slug: "announcement-dialog",
  title: "Announcement dialog",
  category: "app-components",
  interaction: "Press",
  description: "A release-notes dialog with a version badge, staggered highlights and a Reload button that animates through updating and ready. Optionally mandatory.",
  controls: [
    { name: "force", label: "Mandatory update", type: "boolean", default: false },
    { name: "stagger", label: "Highlight stagger", type: "range", min: 0, max: 200, default: 70, unit: "ms" },
  ],
};

const HIGHLIGHTS: Highlight[] = [
  { icon: Truck, title: "Delivery windows", text: "Book a truck slot straight from the goods issue and the driver gets the details." },
  { icon: ScanBarcode, title: "Faster stock counts", text: "Scan a pallet label to jump to its count line. No more scrolling aisles." },
  { icon: ChartNoAxesCombined, title: "Margin by customer", text: "The reports page now breaks gross margin down per customer and month." },
  { icon: BellRing, title: "Smarter reminders", text: "Overdue invoices nudge the right person once a day instead of every hour." },
];

export default function Demo({ force, stagger }: { force: boolean; stagger: number }) {
  const [open, setOpen] = useState(false);
  const [reloads, setReloads] = useState(0);
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        Show release notes
      </button>
      <p className="h-4 text-xs text-muted-foreground">{reloads ? `Reloaded ${reloads} time${reloads > 1 ? "s" : ""} (simulated)` : "A new version is ready"}</p>
      <AnnouncementDialog
        open={open}
        onOpenChange={setOpen}
        version="5.9.0"
        date="December 16"
        title="Deliveries get easier"
        summary="Four things that save a few minutes every day."
        highlights={HIGHLIGHTS}
        force={force}
        stagger={stagger}
        onReload={() => {
          setReloads((n) => n + 1);
          setOpen(false);
        }}
      />
    </div>
  );
}
