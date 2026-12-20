import type { BlockMeta } from "@/gallery/types";
import { StatusBadge } from "@/blocks/status-badge";

export const meta: BlockMeta = {
  slug: "status-badge",
  title: "Status badge",
  category: "app-components",
  interaction: "Press",
  description: "A document status pill you can press to change. The label cross-fades, the pill resizes on a spring, and live statuses pulse their dot.",
  controls: [
    { name: "variant", label: "Variant", type: "select", options: ["soft", "outline", "solid"], default: "soft" },
    { name: "size", label: "Size", type: "select", options: ["sm", "md"], default: "md" },
    { name: "pulse", label: "Pulse live", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

const ROWS = [
  { no: "INV-2041", customer: "Northwind Builders", amount: "$12,480.00", status: "issued" },
  { no: "INV-2042", customer: "Harbor Interiors", amount: "$3,215.50", status: "in-transit" },
  { no: "INV-2043", customer: "Atlas Drywall Co.", amount: "$860.00", status: "draft" },
];

export default function Demo({ variant, size, pulse, bounce }: { variant: "soft" | "outline" | "solid"; size: "sm" | "md"; pulse: boolean; bounce: number }) {
  return (
    <div className="w-full max-w-sm divide-y rounded-xl border bg-card shadow-card">
      {ROWS.map((r) => (
        <div key={r.no} className="flex items-center gap-3 px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{r.customer}</p>
            <p className="text-xs text-muted-foreground" dir="ltr">
              {r.no} · <span className="tabular-nums">{r.amount}</span>
            </p>
          </div>
          <StatusBadge defaultValue={r.status} variant={variant} size={size} pulse={pulse} bounce={bounce} label={`${r.no} status`} />
        </div>
      ))}
    </div>
  );
}
