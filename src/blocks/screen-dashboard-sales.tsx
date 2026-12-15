// Sales dashboard screen for a building-materials supplier: orders and revenue KPIs that count up,
// a weekly revenue bar chart, a revenue-by-category donut, top customers, low-stock alerts and a
// recent-invoices table with status badges and filters.
//
// Hover is the story: bars and donut segments light up and read out their value, rows reveal
// their actions, and the sidebar collapses into an icon rail with a spring. Layout follows the
// container it sits in (@3xl tablet, @5xl desktop); on phones the table becomes a card list and a
// bottom tab bar replaces the sidebar. Landmarks, labelled controls and aria-live for the reorder
// toast are included; everything calms down under prefers-reduced-motion.

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Boxes,
  Check,
  ChevronsLeft,
  LayoutDashboard,
  PackageOpen,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  TriangleExclamationPoint,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenDashboardSalesProps = {
  /** Start with the sidebar collapsed to an icon rail (desktop). */
  collapsed?: boolean;
  /** Skeleton first, then content. */
  skeleton?: boolean;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

type Period = "Today" | "Week" | "Month";
const PERIODS: Period[] = ["Today", "Week", "Month"];
const KPI = {
  Today: { orders: 86, revenue: 48210, aov: 560, due: 212400 },
  Week: { orders: 512, revenue: 301450, aov: 589, due: 212400 },
  Month: { orders: 2184, revenue: 1284300, aov: 588, due: 212400 },
} as const;
const KPI_DELTAS = { orders: 8.4, revenue: 12.1, aov: 3.2, due: -5.6 };

const WEEKS = [212, 236, 198, 254, 281, 243, 267, 305, 288, 322, 296, 341].map((v, i) => ({ label: `Wk ${41 + i}`, k: v, orders: 380 + ((i * 53) % 90) }));

const CATEGORIES = [
  { name: "Drywall boards", value: 412000, color: "var(--chart-1)" },
  { name: "Metal framing", value: 286000, color: "var(--chart-2)" },
  { name: "Ceiling tiles", value: 241000, color: "var(--chart-4)" },
  { name: "Insulation", value: 198000, color: "var(--chart-3)" },
  { name: "Fasteners & compound", value: 147300, color: "var(--chart-5)" },
];

const CUSTOMERS = [
  { name: "Harbor Construction", orders: 42, revenue: 186400 },
  { name: "Brightside Interiors", orders: 31, revenue: 142900 },
  { name: "Okafor & Sons Builders", orders: 27, revenue: 118250 },
  { name: "Lindqvist Renovations", orders: 19, revenue: 87600 },
  { name: "Metro Fitout Co.", orders: 16, revenue: 71300 },
];

const STOCK = [
  { sku: "GB-1200-12", name: "Gypsum board 12.5mm", left: 140, min: 400, unit: "sheets" },
  { sku: "MS-C70-3M", name: "C-stud 70mm, 3m", left: 85, min: 250, unit: "pcs" },
  { sku: "CT-600-WH", name: "Ceiling tile 600×600", left: 22, min: 120, unit: "boxes" },
  { sku: "JC-20KG", name: "Joint compound 20kg", left: 36, min: 90, unit: "pails" },
];

type Status = "Paid" | "Pending" | "Overdue" | "Draft";
const INVOICES: { id: string; customer: string; date: string; amount: number; status: Status }[] = [
  { id: "INV-2048", customer: "Harbor Construction", date: "Dec 15", amount: 18420, status: "Paid" },
  { id: "INV-2047", customer: "Brightside Interiors", date: "Dec 15", amount: 6890, status: "Pending" },
  { id: "INV-2046", customer: "Okafor & Sons Builders", date: "Dec 14", amount: 24150, status: "Pending" },
  { id: "INV-2045", customer: "Lindqvist Renovations", date: "Dec 12", amount: 3260, status: "Paid" },
  { id: "INV-2044", customer: "Metro Fitout Co.", date: "Dec 9", amount: 12780, status: "Overdue" },
  { id: "INV-2043", customer: "Cedar Park Developers", date: "Dec 8", amount: 41200, status: "Paid" },
  { id: "INV-2042", customer: "Alder Street Homes", date: "Dec 6", amount: 5340, status: "Draft" },
  { id: "INV-2041", customer: "Harbor Construction", date: "Dec 4", amount: 9975, status: "Overdue" },
];
const STATUS_DOT: Record<Status, string> = { Paid: "bg-success", Pending: "bg-warning", Overdue: "bg-destructive", Draft: "bg-muted-foreground/60" };
const FILTERS: ("All" | Status)[] = ["All", "Paid", "Pending", "Overdue", "Draft"];

const NAV: { label: string; icon: LucideIcon }[] = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Orders", icon: ShoppingCart },
  { label: "Invoices", icon: Receipt },
  { label: "Inventory", icon: Boxes },
  { label: "Customers", icon: Users },
  { label: "Deliveries", icon: Truck },
];

function useCountUp(target: number, ready: boolean) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    if (!ready) return;
    if (reduce) {
      cur.current = target;
      setV(target);
      return;
    }
    const c = animate(cur.current, target, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => { cur.current = x; setV(x); } });
    return () => c.stop();
  }, [target, ready, reduce]);
  return v;
}

function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)} />;
}

function Initials({ name, className }: { name: string; className?: string }) {
  const parts = name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean);
  return <span aria-hidden className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground", className)}>{(parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")}</span>;
}

function KpiCard({ label, value, fmt, delta, invert, ready }: { label: string; value: number; fmt: (n: number) => string; delta: number; invert?: boolean; ready: boolean }) {
  const v = useCountUp(value, ready);
  const good = invert ? delta < 0 : delta > 0;
  return (
    <div className="group relative overflow-hidden rounded-2xl border bg-card p-3.5 shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-raised @3xl:p-4">
      <span aria-hidden className="pointer-events-none absolute -end-6 -top-6 size-20 rounded-full bg-primary/10 opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100" />
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {ready ? (
        <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight @3xl:text-2xl">{fmt(v)}</p>
      ) : (
        <Skeleton className="mt-2 h-7 w-24" />
      )}
      <p className={cn("mt-1 flex items-center gap-1 text-xs font-medium", good ? "text-success" : "text-destructive")}>
        <ArrowUpRight className={cn("size-3", delta < 0 && "rotate-90")} aria-hidden />
        {Math.abs(delta)}% <span className="font-normal text-muted-foreground">vs last period</span>
      </p>
    </div>
  );
}

function RevenueBars({ ready }: { ready: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = 360;
  return (
    <section aria-label="Weekly revenue" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Revenue by week</h2>
          <p className="text-xs text-muted-foreground">Last 12 weeks, in thousands</p>
        </div>
        <div aria-live="polite" className="text-end text-xs text-muted-foreground">
          {hover === null ? "Hover a bar" : (
            <>
              <span className="block text-sm font-semibold tabular-nums text-foreground">${WEEKS[hover].k}k</span>
              {WEEKS[hover].label} · {WEEKS[hover].orders} orders
            </>
          )}
        </div>
      </div>
      {ready ? (
        <div role="group" aria-label="Revenue bars" dir="ltr" className="mt-4 flex h-44 items-end gap-1.5 @3xl:gap-2" onPointerLeave={() => setHover(null)}>
          {WEEKS.map((w, i) => (
            <button key={w.label} type="button" aria-label={`${w.label}: $${w.k}k, ${w.orders} orders`} onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className="group/bar relative flex h-full min-w-0 flex-1 items-end rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <motion.span
                initial={{ height: 0 }}
                animate={{ height: `${(w.k / max) * 100}%` }}
                transition={{ ...SPRING, delay: 0.03 * i }}
                className={cn("w-full rounded-t-md transition-[background-color,opacity] duration-150", hover === i ? "bg-primary" : i === WEEKS.length - 1 ? "bg-primary/80" : "bg-primary/25", hover !== null && hover !== i && "opacity-60")}
              />
              <span aria-hidden className="absolute inset-x-0 -bottom-5 hidden text-center text-[10px] text-muted-foreground @3xl:block">{i % 2 === 0 ? w.label.slice(3) : ""}</span>
            </button>
          ))}
        </div>
      ) : (
        <Skeleton className="mt-4 h-44 w-full" />
      )}
      <div className="h-4 @3xl:h-5" />
    </section>
  );
}

function Donut({ ready }: { ready: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = CATEGORIES.reduce((s, c) => s + c.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let acc = 0;
  const shown = hover === null ? null : CATEGORIES[hover];
  return (
    <section aria-label="Revenue by category" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
      <h2 className="text-sm font-semibold">Revenue by category</h2>
      <p className="text-xs text-muted-foreground">This month</p>
      {ready ? (
        <div className="mt-4 flex flex-col items-center gap-4 @md:flex-row @3xl:flex-col @5xl:flex-row">
          <div className="relative size-36 shrink-0" onPointerLeave={() => setHover(null)}>
            <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="10" className="stroke-muted" />
              {CATEGORIES.map((c, i) => {
                const len = (c.value / total) * C;
                const off = acc;
                acc += len;
                return (
                  <motion.circle
                    key={c.name}
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    strokeLinecap="butt"
                    stroke={c.color}
                    initial={{ strokeDasharray: `0 ${C}` }}
                    animate={{ strokeDasharray: `${Math.max(0, len - 2)} ${C}`, strokeWidth: hover === i ? 13 : 10, opacity: hover === null || hover === i ? 1 : 0.35 }}
                    transition={{ ...SPRING, delay: 0.06 * i }}
                    style={{ strokeDashoffset: -off }}
                    onPointerEnter={() => setHover(i)}
                  />
                );
              })}
            </svg>
            <div aria-live="polite" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-semibold tabular-nums">{shown ? `${Math.round((shown.value / total) * 100)}%` : money(total / 1000) + "k"}</span>
              <span className="max-w-20 truncate text-[10px] text-muted-foreground">{shown ? shown.name : "Total"}</span>
            </div>
          </div>
          <ul className="w-full min-w-0 flex-1">
            {CATEGORIES.map((c, i) => (
              <li key={c.name}>
                <button type="button" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className={cn("flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 text-sm transition-[background-color,opacity] hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", hover !== null && hover !== i && "opacity-50")}>
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                  <span className="min-w-0 flex-1 truncate text-start">{c.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{money(c.value / 1000)}k</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Skeleton className="mt-4 h-36 w-full" />
      )}
    </section>
  );
}

function StockAlerts({ ready, onRequest }: { ready: boolean; onRequest: (name: string) => void }) {
  const [asked, setAsked] = useState<Set<string>>(new Set());
  return (
    <section aria-label="Low stock" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><TriangleExclamationPoint className="size-4 text-warning" aria-hidden />Low stock</h2>
        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium tabular-nums">{STOCK.length - asked.size} to reorder</span>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {ready ? STOCK.map((s, i) => {
          const done = asked.has(s.sku);
          const pct = Math.round((s.left / s.min) * 100);
          return (
            <motion.li key={s.sku} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.05 * i }} className="group flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.left} / {s.min} {s.unit}</p>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ ...SPRING, delay: 0.1 + 0.05 * i }} className={cn("h-full rounded-full", pct < 30 ? "bg-destructive" : "bg-warning")} />
                </div>
              </div>
              <button
                type="button"
                disabled={done}
                onClick={() => { setAsked((a) => new Set(a).add(s.sku)); onRequest(s.name); }}
                aria-label={done ? `${s.name} reorder requested` : `Reorder ${s.name}`}
                className={cn("flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-[background-color,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", done ? "bg-success/10 text-success" : "hover:bg-muted")}
              >
                {done ? <Check className="size-4" aria-hidden /> : <PackageOpen className="size-4" aria-hidden />}
                <span className="hidden @md:inline">{done ? "Requested" : "Reorder"}</span>
              </button>
            </motion.li>
          );
        }) : Array.from({ length: 3 }, (_, i) => <li key={i}><Skeleton className="h-10 w-full" /></li>)}
      </ul>
    </section>
  );
}

function TopCustomers({ ready }: { ready: boolean }) {
  const max = CUSTOMERS[0].revenue;
  return (
    <section aria-label="Top customers" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
      <h2 className="text-sm font-semibold">Top customers</h2>
      <ul className="mt-2 flex flex-col">
        {ready ? CUSTOMERS.map((c, i) => (
          <motion.li key={c.name} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ ...SPRING, delay: 0.05 * i }}>
            <button type="button" className="group flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-start transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Initials name={c.name} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">{c.name}</span>
                  <span className="text-sm font-medium tabular-nums">{money(c.revenue)}</span>
                </span>
                <span className="mt-1 flex items-center gap-2">
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary/60 transition-[width,background-color] duration-500 group-hover:bg-primary" style={{ width: `${(c.revenue / max) * 100}%` }} /></span>
                  <span className="text-xs tabular-nums text-muted-foreground">{c.orders} orders</span>
                </span>
              </span>
            </button>
          </motion.li>
        )) : Array.from({ length: 4 }, (_, i) => <li key={i} className="py-1.5"><Skeleton className="h-11 w-full" /></li>)}
      </ul>
    </section>
  );
}

function Invoices({ ready }: { ready: boolean }) {
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState<"All" | Status>("All");
  const [q, setQ] = useState("");
  const rows = useMemo(() => INVOICES.filter((r) => (filter === "All" || r.status === filter) && (r.customer + r.id).toLowerCase().includes(q.trim().toLowerCase())), [filter, q]);
  const counts = (f: "All" | Status) => (f === "All" ? INVOICES.length : INVOICES.filter((r) => r.status === f).length);
  return (
    <section aria-label="Recent invoices" className="overflow-hidden rounded-2xl border bg-card shadow-card">
      <div className="flex flex-col gap-3 p-4 @3xl:flex-row @3xl:items-center @3xl:justify-between @3xl:p-5">
        <h2 className="text-sm font-semibold">Recent invoices</h2>
        <div className="flex flex-col gap-2 @md:flex-row @md:items-center">
          <div role="group" aria-label="Filter by status" className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {FILTERS.map((f) => {
              const on = f === filter;
              return (
                <button key={f} type="button" aria-pressed={on} onClick={() => setFilter(f)} className={cn("relative h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "border-transparent text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                  {on && <motion.span layoutId="inv-chip" transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                  <span className="relative">{f} <span className="tabular-nums opacity-70">{counts(f)}</span></span>
                </button>
              );
            })}
          </div>
          <label className="relative block">
            <span className="sr-only">Search invoices</span>
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-10 w-full rounded-xl border bg-background ps-9 pe-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 @md:w-44" />
          </label>
        </div>
      </div>
      <div role="row" aria-hidden className="hidden grid-cols-[96px_minmax(0,1fr)_88px_110px_104px] gap-3 border-y bg-muted/40 px-5 py-2 text-xs font-medium text-muted-foreground @3xl:grid">
        <span>Invoice</span><span>Customer</span><span>Date</span><span className="text-end">Amount</span><span>Status</span>
      </div>
      <ul aria-live="polite">
        {!ready ? Array.from({ length: 5 }, (_, i) => <li key={i} className="border-t px-4 py-3 @3xl:px-5"><Skeleton className="h-8 w-full" /></li>) : (
          <AnimatePresence initial={false} mode="popLayout">
            {rows.map((r, i) => (
              <motion.li key={r.id} layout={!reduce} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ ...SPRING, delay: Math.min(i, 6) * 0.025 }} className="group relative border-t first:border-t-0 @3xl:first:border-t">
                <button type="button" className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2.5 text-start transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 @3xl:grid-cols-[96px_minmax(0,1fr)_88px_110px_104px] @3xl:px-5">
                  <span className="order-2 text-xs text-muted-foreground @3xl:order-none @3xl:text-sm @3xl:font-medium @3xl:text-foreground">{r.id}<span className="@3xl:hidden"> · {r.date}</span></span>
                  <span className="order-1 truncate text-sm font-medium @3xl:order-none">{r.customer}</span>
                  <span className="hidden text-sm text-muted-foreground @3xl:block">{r.date}</span>
                  <span className="order-3 text-end text-sm font-semibold tabular-nums @3xl:order-none @3xl:font-medium">{money(r.amount)}</span>
                  <span className="order-4 flex justify-end @3xl:order-none @3xl:justify-start"><Badge status={r.status} /></span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        )}
        {ready && rows.length === 0 && (
          <li className="flex flex-col items-center gap-1 border-t px-4 py-10 text-center">
            <Receipt className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">No invoices match</p>
            <p className="text-xs text-muted-foreground">Try a different status or clear the search.</p>
          </li>
        )}
      </ul>
    </section>
  );
}

function Badge({ status }: { status: Status }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border bg-background px-2 text-xs font-medium">
      <span className={cn("size-1.5 rounded-full", STATUS_DOT[status])} aria-hidden />
      {status}
    </span>
  );
}

export function ScreenDashboardSales({ collapsed: startCollapsed = false, skeleton = true, className }: ScreenDashboardSalesProps) {
  const reduce = useReducedMotion();
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const [period, setPeriod] = useState<Period>("Month");
  const [nav, setNav] = useState("Dashboard");
  const [ready, setReady] = useState(!skeleton);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!skeleton) return;
    const t = window.setTimeout(() => setReady(true), reduce ? 0 : 700);
    return () => window.clearTimeout(t);
  }, [skeleton, reduce]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const k = KPI[period];
  const pad = "p-4 @3xl:p-6";

  return (
    <div className={cn("@container relative flex h-full w-full overflow-hidden bg-background text-foreground", className)}>
      <motion.nav
        aria-label="Primary"
        initial={false}
        animate={{ width: collapsed ? 64 : 232 }}
        transition={SPRING}
        className="hidden shrink-0 flex-col gap-1 overflow-hidden border-e bg-card p-3 @5xl:flex"
      >
        <div className="mb-4 flex items-center gap-2.5 px-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Boxes className="size-5" aria-hidden /></span>
          {!collapsed && <span className="truncate text-sm font-semibold leading-tight">Northline<br /><span className="font-normal text-muted-foreground">Building Supply</span></span>}
        </div>
        <SideNav items={NAV} active={nav} onPick={setNav} collapsed={collapsed} id="desk" />
        <button type="button" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} className="mt-auto flex h-10 items-center gap-3 rounded-xl px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ChevronsLeft className={cn("size-[18px] shrink-0 transition-transform duration-300 rtl:rotate-180", collapsed && "rotate-180 rtl:rotate-0")} aria-hidden />
          {!collapsed && "Collapse"}
        </button>
      </motion.nav>
      <nav aria-label="Primary" className="hidden w-16 shrink-0 flex-col items-center gap-1 border-e bg-card py-3 @3xl:flex @5xl:hidden">
        <span className="mb-3 flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Boxes className="size-5" aria-hidden /></span>
        <SideNav items={NAV} active={nav} onPick={setNav} collapsed id="tab" />
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 @3xl:px-6">
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight @3xl:text-lg">{nav === "Dashboard" ? "Sales overview" : nav}</h1>
          <div role="radiogroup" aria-label="Period" className="relative flex rounded-xl bg-muted p-1">
            {PERIODS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={p === period} onClick={() => setPeriod(p)} className={cn("relative h-8 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", p === period ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                {p === period && <motion.span layoutId="sales-period" transition={SPRING} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
                <span className="relative">{p}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setToast("Draft order ORD-3120 created")} className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @md:px-4">
            <Plus className="size-4" aria-hidden /><span className="sr-only @md:not-sr-only">New order</span>
          </button>
        </header>

        <main className={cn("min-h-0 flex-1 overflow-auto pb-24 @3xl:pb-6", pad)}>
          {nav !== "Dashboard" ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-2 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Boxes className="size-5" aria-hidden /></span>
              <p className="text-sm font-medium">{nav} lives in the full app</p>
              <button type="button" onClick={() => setNav("Dashboard")} className="mt-2 h-10 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Back to dashboard</button>
            </div>
          ) : (
            <div className="mx-auto flex max-w-6xl flex-col gap-4">
              <section aria-label="Key figures" className="grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4">
                <KpiCard label="Orders" value={k.orders} fmt={(n) => Math.round(n).toLocaleString("en-US")} delta={KPI_DELTAS.orders} ready={ready} />
                <KpiCard label="Revenue" value={k.revenue} fmt={(n) => money(n)} delta={KPI_DELTAS.revenue} ready={ready} />
                <KpiCard label="Avg. order" value={k.aov} fmt={(n) => money(n)} delta={KPI_DELTAS.aov} ready={ready} />
                <KpiCard label="Outstanding" value={k.due} fmt={(n) => money(n)} delta={KPI_DELTAS.due} invert ready={ready} />
              </section>
              <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <RevenueBars ready={ready} />
                <Donut ready={ready} />
              </div>
              <div className="grid grid-cols-1 gap-4 @5xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <Invoices ready={ready} />
                <div className="flex flex-col gap-4 @3xl:grid @3xl:grid-cols-2 @5xl:flex">
                  <StockAlerts ready={ready} onRequest={(n) => setToast(`Reorder requested: ${n}`)} />
                  <TopCustomers ready={ready} />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <nav aria-label="Primary" className="absolute inset-x-0 bottom-0 z-10 flex border-t bg-card/95 px-2 pb-4 pt-1.5 backdrop-blur @3xl:hidden">
        {NAV.slice(0, 5).map(({ label, icon: Icon }) => {
          const on = nav === label;
          return (
            <button key={label} type="button" onClick={() => setNav(label)} aria-current={on ? "page" : undefined} className={cn("relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "text-primary" : "text-muted-foreground")}>
              {on && <motion.span layoutId="sales-tab" transition={SPRING} className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary" />}
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          );
        })}
      </nav>

      <div aria-live="polite" role="status" className="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex justify-center px-4 @3xl:bottom-6">
        <AnimatePresence>
          {toast && (
            <motion.p key={toast} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="flex items-center gap-2 rounded-xl border bg-popover px-4 py-2.5 text-sm font-medium shadow-raised">
              <Check className="size-4 text-success" aria-hidden />{toast}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function SideNav({ items, active, onPick, collapsed, id }: { items: { label: string; icon: LucideIcon }[]; active: string; onPick: (l: string) => void; collapsed: boolean; id: string }) {
  return (
    <>
      {items.map(({ label, icon: Icon }) => {
        const on = active === label;
        return (
          <button key={label} type="button" title={label} onClick={() => onPick(label)} aria-current={on ? "page" : undefined} className={cn("relative flex h-10 items-center gap-3 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", collapsed ? "w-10 justify-center" : "w-full px-2.5", on ? "text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground")}>
            {on && <motion.span layoutId={`sales-nav-${id}`} transition={SPRING} className="absolute inset-0 rounded-xl bg-muted" />}
            <Icon className="relative size-[18px] shrink-0" aria-hidden />
            {collapsed ? <span className="sr-only">{label}</span> : <span className="relative truncate">{label}</span>}
          </button>
        );
      })}
    </>
  );
}
