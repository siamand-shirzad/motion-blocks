// Stock level badge: a status pill with a mini bar that compares on-hand stock
// with its reorder level. The pill reads Out of stock, Low, Healthy or Plenty;
// the bar fills toward `max` and a small tick marks the reorder level, so you
// see at a glance how close an item is to needing an order. Hover or focus it
// for a floating readout (on hand, reorder level, days of cover at the current
// daily use, and how many units to order back to the target).
//
// Status is spelled out in text and an icon, never colour alone. The bar fills
// with a spring on mount and when the value changes; the readout is a
// role="tooltip" linked with aria-describedby and opens on keyboard focus too.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck, CircleX, PackageCheck, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type StockStatus = "out" | "low" | "ok" | "plenty";

export type StockLevelBadgeProps = {
  onHand: number;
  reorderLevel: number;
  /** Full scale of the bar; defaults to three times the reorder level. */
  max?: number;
  unit?: string;
  /** Average units sold per day, used for "days of cover". */
  dailyUse?: number;
  /** "pill": badge with a bar under it, "bar": bar and number on one line. */
  variant?: "pill" | "bar";
  /** Bar width in px. */
  width?: number;
  className?: string;
};

export function stockStatus(onHand: number, reorderLevel: number): StockStatus {
  if (onHand <= 0) return "out";
  if (onHand <= reorderLevel) return "low";
  if (onHand >= reorderLevel * 3) return "plenty";
  return "ok";
}

const STATUS: Record<StockStatus, { label: string; icon: LucideIcon; pill: string; bar: string }> = {
  out: { label: "Out of stock", icon: CircleX, pill: "bg-destructive/12 text-destructive", bar: "bg-destructive" },
  low: { label: "Low", icon: CircleAlert, pill: "bg-warning/18 text-warning", bar: "bg-warning" },
  ok: { label: "Healthy", icon: CircleCheck, pill: "bg-success/15 text-success", bar: "bg-success" },
  plenty: { label: "Plenty", icon: PackageCheck, pill: "bg-primary/12 text-primary", bar: "bg-primary" },
};

export function StockLevelBadge({ onHand, reorderLevel, max, unit = "pcs", dailyUse, variant = "pill", width = 112, className }: StockLevelBadgeProps) {
  const [show, setShow] = useState(false);
  const id = useId();
  const status = stockStatus(onHand, reorderLevel);
  const s = STATUS[status];
  const Icon = s.icon;
  const scale = Math.max(max ?? reorderLevel * 3, onHand, 1);
  const fill = Math.max(0, Math.min(1, onHand / scale));
  const mark = Math.min(1, reorderLevel / scale);
  const cover = dailyUse && dailyUse > 0 ? Math.floor(onHand / dailyUse) : null;
  const toOrder = Math.max(0, Math.ceil(reorderLevel * 2 - onHand));

  const bar = (
    <span className="relative block h-1.5 overflow-hidden rounded-full bg-muted" style={{ width }} dir="ltr" aria-hidden>
      <motion.span className={cn("absolute inset-y-0 start-0 rounded-full", s.bar)} initial={{ width: 0 }} animate={{ width: `${fill * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 22 }} />
      <span className="absolute inset-y-0 w-0.5 bg-foreground/60" style={{ left: `${mark * 100}%` }} />
    </span>
  );

  return (
    <span
      tabIndex={0}
      aria-describedby={show ? id : undefined}
      onPointerEnter={() => setShow(true)}
      onPointerLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
      className={cn("relative inline-flex cursor-default rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", variant === "pill" ? "flex-col items-start gap-1.5" : "items-center gap-2", className)}
    >
      {variant === "pill" ? (
        <>
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", s.pill)}>
            <Icon className="size-3.5" />
            {s.label}
            <span className="tabular-nums opacity-80">· {onHand}</span>
          </span>
          {bar}
        </>
      ) : (
        <>
          <Icon className={cn("size-4", s.pill.split(" ")[1])} aria-hidden />
          {bar}
          <span className="text-xs tabular-nums"><span className="font-semibold">{onHand}</span> <span className="text-muted-foreground">{unit} · {s.label}</span></span>
        </>
      )}
      <AnimatePresence>
        {show && (
          <motion.span
            id={id}
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            className="pointer-events-none absolute bottom-full start-0 z-20 mb-2 grid w-48 gap-1 rounded-xl border bg-popover p-3 text-xs text-popover-foreground shadow-raised"
          >
            <span className="font-semibold">{s.label}</span>
            <span className="flex justify-between text-muted-foreground">On hand <b className="font-medium tabular-nums text-foreground">{onHand} {unit}</b></span>
            <span className="flex justify-between text-muted-foreground">Reorder at <b className="font-medium tabular-nums text-foreground">{reorderLevel} {unit}</b></span>
            {cover !== null && <span className="flex justify-between text-muted-foreground">Cover <b className="font-medium tabular-nums text-foreground">{cover} days</b></span>}
            {(status === "low" || status === "out") && <span className="mt-0.5 rounded-md bg-muted px-2 py-1 text-foreground">Order about <b className="tabular-nums">{toOrder}</b> {unit} to get back to target.</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
