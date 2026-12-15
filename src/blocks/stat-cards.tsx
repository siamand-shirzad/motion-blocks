// Stat cards: the KPI row at the top of a dashboard. Each card has a tinted
// icon chip, a big figure that counts up when it first appears, a trend pill
// against the previous period (green when it moves the good way, which you can
// invert for costs), a muted comparison line and a sparkline. Hovering lifts
// the card a touch and the "open" arrow nudges toward the reading end; moving
// across the sparkline scrubs it, with a dot and the day's value. The grid
// adapts to its container (1, 2 or 4 columns), not the viewport.
// Each card is a button when `onSelect` is set; when it has focus, ArrowLeft
// and ArrowRight scrub the sparkline and the value is announced. Count-up is
// skipped for reduced-motion users.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { ArrowUpRight, Boxes, DollarSign, Receipt, TrendingDown, TrendingUp, Warehouse } from "lucide-react";

import { cn } from "@/lib/cn";

export type Stat = {
  id: string;
  label: string;
  value: number;
  previous?: number;
  format?: "currency" | "number" | "percent";
  /** Recent values, oldest first, for the sparkline. */
  history?: number[];
  icon?: ReactNode;
  /** Text after the previous value, e.g. "last month". */
  context?: string;
  /** A rise is bad (costs, overdue, stock alerts). */
  invert?: boolean;
};

export type StatCardsProps = {
  stats?: Stat[];
  onSelect?: (stat: Stat) => void;
  /** Count-up length in ms (0 to show the final value). */
  countUp?: number;
  sparkline?: boolean;
  /** How far a hovered card rises, in px. */
  lift?: number;
  className?: string;
};

const wave = (base: number, amp: number, seed: number) => Array.from({ length: 14 }, (_, i) => Math.round(base + amp * (Math.sin(i * 0.9 + seed) * 0.6 + Math.sin(i * 0.37 + seed * 2) * 0.4) + (i * amp) / 12));

export const SAMPLE_STATS: Stat[] = [
  { id: "revenue", label: "Revenue", value: 284650, previous: 251300, format: "currency", history: wave(19000, 2600, 1), icon: <DollarSign />, context: "last month" },
  { id: "orders", label: "Orders", value: 1284, previous: 1310, format: "number", history: wave(92, 14, 2.4), icon: <Receipt />, context: "last month" },
  { id: "aov", label: "Average order", value: 221.68, previous: 191.83, format: "currency", history: wave(205, 18, 4.1), icon: <Boxes />, context: "last month" },
  { id: "stock", label: "Low-stock items", value: 7, previous: 12, format: "number", history: [12, 11, 13, 12, 10, 11, 9, 10, 9, 8, 9, 8, 7, 7], icon: <Warehouse />, context: "last week", invert: true },
];

const fmt = (n: number, f: Stat["format"], compact = false) =>
  f === "currency"
    ? n.toLocaleString("en-US", { style: "currency", currency: "USD", notation: compact ? "compact" : "standard", maximumFractionDigits: compact || n >= 1000 ? (compact ? 1 : 0) : 2 })
    : f === "percent"
      ? `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`
      : n.toLocaleString("en-US", { notation: compact ? "compact" : "standard", maximumFractionDigits: compact ? 1 : 0 });

function CountUp({ value, format, duration }: { value: number; format: Stat["format"]; duration: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(duration && !reduced ? 0 : value);
  const from = useRef(0);
  useEffect(() => {
    if (!inView) return;
    if (!duration || reduced) return setShown(value);
    const c = animate(from.current, value, { duration: duration / 1000, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(v) });
    from.current = value;
    return () => c.stop();
  }, [inView, value, duration, reduced]);
  const whole = format !== "currency" || value >= 1000 ? Math.round(shown) : shown;
  return <span ref={ref}>{fmt(whole, format)}</span>;
}

function Card({ stat, onSelect, countUp, sparkline, lift, index }: { stat: Stat; onSelect?: (s: Stat) => void; countUp: number; sparkline: boolean; lift: number; index: number }) {
  const [hot, setHot] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const values = stat.history ?? [];
  const lo = Math.min(...values), hi = Math.max(...values);
  const W = 120, H = 36;
  const pt = (v: number, i: number) => [(i / Math.max(1, values.length - 1)) * W, H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 8)] as const;
  const line = values.map((v, i) => pt(v, i).join(",")).join(" ");
  const change = stat.previous ? ((stat.value - stat.previous) / Math.abs(stat.previous)) * 100 : null;
  const good = change === null ? null : (change >= 0) !== !!stat.invert;

  const scrub = (clientX: number) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r || !values.length) return;
    const t = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHot(Math.round(t * (values.length - 1)));
  };

  return (
    <motion.div
      role={onSelect ? "button" : "group"}
      aria-label={stat.label}
      tabIndex={0}
      onClick={onSelect ? () => onSelect(stat) : undefined}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          return onSelect(stat);
        }
        if (!values.length || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault();
        setHot((h) => Math.min(values.length - 1, Math.max(0, (h ?? values.length - 1) + (e.key === "ArrowRight" ? 1 : -1))));
      }}
      onBlur={() => setHot(null)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 30, delay: index * 0.06 } }}
      whileHover={{ y: -lift }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className={cn("group relative flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 text-start shadow-card outline-none transition-[border-color,box-shadow] duration-200 hover:border-primary/30 hover:shadow-raised focus-visible:ring-[3px] focus-visible:ring-ring/50", onSelect && "cursor-pointer")}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">{stat.icon}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{stat.label}</span>
        <ArrowUpRight aria-hidden className="size-4 text-muted-foreground transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span dir="ltr" className="text-2xl font-semibold tracking-tight tabular-nums">
          <CountUp value={stat.value} format={stat.format} duration={countUp} />
        </span>
        {change !== null && (
          <span
            dir="ltr"
            className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium tabular-nums", good ? "bg-success/12 text-[color-mix(in_oklab,var(--success)_85%,var(--foreground))]" : "bg-destructive/10 text-destructive")}
            aria-label={`${change >= 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)} percent`}
          >
            {change >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            {Math.abs(change).toFixed(1)}%
          </span>
        )}
      </div>
      {stat.previous !== undefined && (
        <p className="-mt-1.5 text-xs text-muted-foreground">
          <span dir="ltr" className="font-medium tabular-nums text-foreground">{fmt(stat.previous, stat.format, true)}</span> {stat.context}
        </p>
      )}
      {sparkline && values.length > 1 && (
        <div className="relative mt-auto" dir="ltr">
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="h-9 w-full touch-none overflow-visible text-primary"
            onPointerMove={(e) => scrub(e.clientX)}
            onPointerDown={(e) => scrub(e.clientX)}
            onPointerLeave={() => setHot(null)}
            aria-hidden
          >
            <polygon points={`0,${H} ${line} ${W},${H}`} fill="currentColor" className="opacity-[0.07] transition-opacity group-hover:opacity-[0.12]" />
            <motion.polyline
              points={line}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: "easeOut", delay: 0.15 + index * 0.06 }}
            />
            {hot !== null && <line x1={pt(values[hot], hot)[0]} x2={pt(values[hot], hot)[0]} y1={0} y2={H} stroke="currentColor" strokeOpacity={0.25} vectorEffect="non-scaling-stroke" />}
          </svg>
          {hot !== null && (
            <>
              <motion.span
                aria-hidden
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary shadow"
                animate={{ left: `${(pt(values[hot], hot)[0] / W) * 100}%`, top: `${(pt(values[hot], hot)[1] / H) * 100}%` }}
                transition={{ type: "spring", stiffness: 700, damping: 40 }}
              />
              <span
                role="status"
                className="pointer-events-none absolute -top-6 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-background"
                style={{ left: `${Math.min(85, Math.max(15, (hot / (values.length - 1)) * 100))}%` }}
              >
                {values.length - 1 - hot === 0 ? "Today" : `${values.length - 1 - hot}d ago`} · {fmt(values[hot], stat.format, true)}
              </span>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function StatCards({ stats = SAMPLE_STATS, onSelect, countUp = 1100, sparkline = true, lift = 3, className }: StatCardsProps) {
  return (
    <div className={cn("@container w-full", className)}>
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @4xl:grid-cols-4">
        {stats.map((s, i) => (
          <Card key={s.id} stat={s} onSelect={onSelect} countUp={countUp} sparkline={sparkline} lift={lift} index={i} />
        ))}
      </div>
    </div>
  );
}
