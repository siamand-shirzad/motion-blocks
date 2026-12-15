// Expenses: a month's spending as a donut with a category list beside it.
// Hovering a slice or a row lifts that slice out along its middle on a
// spring, fades the others, and the centre of the donut rolls over to the
// category's amount and share; with nothing hovered the centre shows the
// total. The rows are real buttons, so Tab or the arrow keys walk the
// categories with the same effect. The list follows the page direction; the
// donut is a circle and amounts stay left-to-right.

import { useId, useRef, useState, type ComponentType, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Car, Film, House, Plane, ShoppingCart, Utensils } from "lucide-react";

import { cn } from "@/lib/cn";

export type Expense = { label: string; amount: number; color: string; icon?: ComponentType<{ className?: string }> };

export type ExpensesProps = {
  items?: Expense[];
  month?: string;
  /** Ring thickness in px. */
  thickness?: number;
  /** Gap between slices in degrees. */
  padAngle?: number;
  /** How far the hovered slice lifts out, in px. */
  pop?: number;
  size?: number;
  className?: string;
};

const DEFAULT_ITEMS: Expense[] = [
  { label: "Rent", amount: 1850, color: "var(--chart-1)", icon: House },
  { label: "Groceries", amount: 612.4, color: "var(--chart-2)", icon: ShoppingCart },
  { label: "Transport", amount: 238.9, color: "var(--chart-3)", icon: Car },
  { label: "Dining out", amount: 341.75, color: "var(--chart-4)", icon: Utensils },
  { label: "Travel", amount: 480, color: "var(--chart-5)", icon: Plane },
  { label: "Streaming", amount: 54.97, color: "var(--muted-foreground)", icon: Film },
];

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(r1, a0)}A${r1},${r1} 0 ${large} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 ${large} 0 ${p(r0, a0)}Z`;
}

export function Expenses({ items = DEFAULT_ITEMS, month = "November", thickness = 22, padAngle = 2, pop = 6, size = 148, className }: ExpensesProps) {
  const [active, setActive] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const uid = useId();
  const total = items.reduce((s, i) => s + i.amount, 0);
  const c = size / 2;
  const r1 = c - pop - 2;
  const r0 = Math.max(4, r1 - thickness);
  const pad = (padAngle * Math.PI) / 180;

  let start = -Math.PI / 2;
  const slices = items.map((it) => {
    const sweep = (it.amount / total) * Math.PI * 2;
    const a0 = start + pad / 2;
    const a1 = start + sweep - pad / 2;
    const mid = start + sweep / 2;
    start += sweep;
    return { a0, a1: Math.max(a0 + 0.001, a1), mid };
  });

  const shown = active === null ? null : items[active];
  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const next = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    list.current?.querySelectorAll("button")[Math.max(0, Math.min(items.length - 1, next))]?.focus();
  };

  return (
    <div className={cn("flex w-full max-w-md items-center gap-4", className)} onPointerLeave={() => setActive(null)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="block overflow-visible" aria-hidden>
          {items.map((it, i) => {
            const s = slices[i];
            const on = active === i;
            return (
              <motion.path
                key={it.label}
                d={arc(c, c, r0, r1, s.a0, s.a1)}
                fill={it.color}
                className="cursor-pointer"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: active !== null && !on ? 0.3 : 1,
                  x: on ? Math.cos(s.mid) * pop : 0,
                  y: on ? Math.sin(s.mid) * pop : 0,
                }}
                transition={{ type: "spring", stiffness: 520, damping: 26 }}
                onPointerEnter={() => setActive(i)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={shown?.label ?? "total"}
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              transition={{ type: "spring", stiffness: 500, damping: 34 }}
            >
              <div className="text-[10px] text-muted-foreground">{shown?.label ?? `${month} spend`}</div>
              <div dir="ltr" className="text-base font-semibold tabular-nums">{usd(Math.round(shown?.amount ?? total))}</div>
              <div className="text-[10px] tabular-nums text-muted-foreground">{shown ? `${((shown.amount / total) * 100).toFixed(1)}%` : `${items.length} categories`}</div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <ul ref={list} className="flex min-w-0 flex-1 flex-col">
        {items.map((it, i) => {
          const Icon = it.icon;
          const on = active === i;
          return (
            <li key={it.label}>
              <button
                type="button"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onKeyDown={onKey(i)}
                aria-label={`${it.label}: ${usd(it.amount)}, ${((it.amount / total) * 100).toFixed(1)}% of spending`}
                className={cn(
                  "relative flex h-10 w-full items-center gap-2 rounded-md px-1.5 text-start text-xs outline-none transition-opacity focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active !== null && !on && "opacity-50",
                )}
              >
                {on && <motion.span layoutId={`${uid}-row`} className="absolute inset-0 rounded-md bg-muted" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative flex size-5 shrink-0 items-center justify-center rounded-md" style={{ background: `color-mix(in oklch, ${it.color} 18%, transparent)`, color: it.color }}>
                  {Icon ? <Icon className="size-3" /> : <span className="size-1.5 rounded-full" style={{ background: it.color }} />}
                </span>
                <span className="relative min-w-0 flex-1 truncate">{it.label}</span>
                <span dir="ltr" className="relative tabular-nums text-muted-foreground">{usd(Math.round(it.amount))}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
