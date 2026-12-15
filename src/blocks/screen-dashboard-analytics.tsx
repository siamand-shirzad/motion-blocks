// Analytics dashboard screen: sidebar (full on desktop, icon rail on tablet, bottom tab bar on
// phone), KPI cards whose digits roll like an odometer, an area chart that morphs between date
// ranges and follows the pointer with a crosshair, a top-pages table and a traffic-source split.
//
// Hover is the main gesture: hovering a KPI lifts it, hovering the chart reads out any point
// (arrow keys do the same when the chart is focused), hovering a source dims the rest of the bar.
// It sizes itself with container queries (@3xl tablet, @5xl desktop), never the viewport, so it
// fills whatever frame it is placed in. Skeletons give way to content on first mount.
// Accessibility: header / nav / main landmarks, range control is a tablist, the chart is a slider
// with a text value, motion calms down under prefers-reduced-motion.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  ChartColumn,
  Clock,
  Eye,
  LayoutDashboard,
  MousePointerClick,
  Search,
  Settings,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenDashboardAnalyticsProps = {
  /** Tighter paddings and smaller cards. */
  dense?: boolean;
  /** Which theme chart colour draws the main series. */
  accent?: "chart-1" | "chart-2" | "chart-3" | "chart-4" | "chart-5";
  /** Show skeletons first, then the data. */
  skeleton?: boolean;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const POINTS = 24;
const W = 600;
const H = 240;

type RangeKey = "24h" | "7d" | "30d" | "90d";
const RANGES: { key: RangeKey; label: string; long: string; ticks: string[] }[] = [
  { key: "24h", label: "24h", long: "Last 24 hours", ticks: ["12 AM", "6 AM", "12 PM", "6 PM", "Now"] },
  { key: "7d", label: "7d", long: "Last 7 days", ticks: ["Mon", "Wed", "Fri", "Sun", "Today"] },
  { key: "30d", label: "30d", long: "Last 30 days", ticks: ["Nov 17", "Nov 24", "Dec 1", "Dec 8", "Dec 16"] },
  { key: "90d", label: "90d", long: "Last 90 days", ticks: ["Sep 17", "Oct 17", "Nov 1", "Nov 20", "Dec 16"] },
];

type MetricKey = "visitors" | "views" | "bounce" | "duration";
type Metric = {
  key: MetricKey;
  label: string;
  icon: LucideIcon;
  kind: "sum" | "avg";
  values: number[];
  deltas: number[];
  /** A falling number is good news (bounce rate). */
  invert?: boolean;
  fmt: (n: number) => string;
};
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const METRICS: Metric[] = [
  { key: "visitors", label: "Visitors", icon: Users, kind: "sum", values: [4820, 31940, 128430, 361200], deltas: [4.2, 12.8, 8.1, 15.4], fmt: num },
  { key: "views", label: "Pageviews", icon: Eye, kind: "sum", values: [12906, 88410, 342180, 1004300], deltas: [3.1, 9.4, 6.2, 11.8], fmt: num },
  { key: "bounce", label: "Bounce rate", icon: MousePointerClick, kind: "avg", values: [42.3, 41.1, 39.8, 38.4], deltas: [-1.2, -2.4, -3.1, -4.0], invert: true, fmt: (n) => `${n.toFixed(1)}%` },
  { key: "duration", label: "Avg. session", icon: Clock, kind: "avg", values: [152, 171, 184, 196], deltas: [2.6, 5.1, 3.8, 7.2], fmt: (n) => `${Math.floor(n / 60)}m ${String(Math.round(n % 60)).padStart(2, "0")}s` },
];

const PAGES = [
  { path: "/", title: "Home", views: 48210, delta: 6.4 },
  { path: "/pricing", title: "Pricing", views: 31480, delta: 12.1 },
  { path: "/blog/motion-for-product-teams", title: "Motion for product teams", views: 24960, delta: 31.8 },
  { path: "/docs/getting-started", title: "Getting started", views: 19725, delta: -2.3 },
  { path: "/changelog", title: "Changelog", views: 12340, delta: 4.9 },
  { path: "/customers/northwind", title: "Northwind case study", views: 8915, delta: -7.5 },
];

const SOURCES = [
  { name: "Organic search", share: 38, visits: 48800, color: "var(--chart-1)" },
  { name: "Direct", share: 27, visits: 34680, color: "var(--chart-2)" },
  { name: "Social", share: 16, visits: 20550, color: "var(--chart-4)" },
  { name: "Referral", share: 12, visits: 15410, color: "var(--chart-3)" },
  { name: "Email", share: 7, visits: 8990, color: "var(--chart-5)" },
];

const NAV: { label: string; icon: LucideIcon }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Realtime", icon: Activity },
  { label: "Audience", icon: Users },
  { label: "Reports", icon: ChartColumn },
  { label: "Settings", icon: Settings },
];

/** A deterministic wavy 0–1 series so every render and range looks the same. */
function shapeFor(seed: number): number[] {
  return Array.from({ length: POINTS }, (_, i) => {
    const v = 0.5 + 0.26 * Math.sin(i * 0.52 + seed) + 0.13 * Math.sin(i * 1.37 + seed * 2.1) + 0.1 * (i / (POINTS - 1));
    return Math.min(0.97, Math.max(0.06, v));
  });
}

function linePath(ys: number[]): string {
  const dx = W / (ys.length - 1);
  let d = `M0 ${ys[0].toFixed(1)}`;
  for (let i = 1; i < ys.length; i++) {
    const x0 = (i - 1) * dx;
    const x1 = i * dx;
    const mid = (x0 + x1) / 2;
    d += ` C${mid.toFixed(1)} ${ys[i - 1].toFixed(1)} ${mid.toFixed(1)} ${ys[i].toFixed(1)} ${x1.toFixed(1)} ${ys[i].toFixed(1)}`;
  }
  return d;
}

/** One digit of a rolling number: a column of 0–9 that slides to the digit. */
function Digit({ d }: { d: number }) {
  return (
    <span aria-hidden className="relative inline-block h-[1.15em] w-[0.6em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col will-change-transform" initial={{ y: "0%" }} animate={{ y: `${-d * 10}%` }} transition={{ type: "spring", stiffness: 140, damping: 20, mass: 0.9 }}>
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n} className="flex h-[1.15em] items-center justify-center">{n}</span>
        ))}
      </motion.span>
    </span>
  );
}

function RollNumber({ text, className }: { text: string; className?: string }) {
  return (
    <span dir="ltr" className={cn("inline-flex items-center tabular-nums leading-none", className)}>
      <span className="sr-only">{text}</span>
      {[...text].map((ch, i) => {
        const key = text.length - i; // keyed from the right so existing wheels keep turning
        return /\d/.test(ch) ? <Digit key={key} d={Number(ch)} /> : <span key={key} aria-hidden className="whitespace-pre">{ch}</span>;
      })}
    </span>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)} />;
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary", className)}>
      {name.split(" ").map((p) => p[0]).join("")}
    </span>
  );
}

function Delta({ value, invert }: { value: number; invert?: boolean }) {
  const up = value >= 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums", good ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive")}>
      <Icon className="size-3" aria-hidden />
      {Math.abs(value).toFixed(1)}%
      <span className="sr-only">{good ? " improvement" : " decline"}</span>
    </span>
  );
}

function Tabs({ value, onChange, className }: { value: RangeKey; onChange: (k: RangeKey) => void; className?: string }) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const dir = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = e.key === "ArrowRight" ? dir : e.key === "ArrowLeft" ? -dir : 0;
    if (!step) return;
    e.preventDefault();
    const n = (i + step + RANGES.length) % RANGES.length;
    onChange(RANGES[n].key);
    refs.current[n]?.focus();
  };
  return (
    <div role="tablist" aria-label="Date range" className={cn("relative inline-flex rounded-xl bg-muted p-1", className)}>
      {RANGES.map((r, i) => {
        const on = r.key === value;
        return (
          <button
            key={r.key}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            type="button"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(r.key)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn("relative h-8 min-w-11 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {on && <motion.span layoutId={`range-${id}`} transition={SPRING} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
            <span className="relative">{r.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Sparkline({ ys, active }: { ys: number[]; active: boolean }) {
  const pts = ys.map((y) => (1 - y) * 28 + 2);
  const dx = 100 / (pts.length - 1);
  const d = pts.map((y, i) => `${i ? "L" : "M"}${(i * dx).toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <svg aria-hidden viewBox="0 0 100 32" preserveAspectRatio="none" className="h-8 w-full overflow-visible">
      <path d={d} fill="none" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" className={cn("transition-[stroke] duration-200", active ? "stroke-primary" : "stroke-muted-foreground/40 group-hover:stroke-primary")} />
    </svg>
  );
}

export function ScreenDashboardAnalytics({ dense = false, accent = "chart-1", skeleton = true, className }: ScreenDashboardAnalyticsProps) {
  const reduce = useReducedMotion();
  const [range, setRange] = useState<RangeKey>("7d");
  const [metric, setMetric] = useState<MetricKey>("visitors");
  const [nav, setNav] = useState("Overview");
  const [loading, setLoading] = useState(skeleton);
  const [hover, setHover] = useState<number | null>(null);
  const [source, setSource] = useState<number | null>(null);
  const [pageHover, setPageHover] = useState<number | null>(null);

  useEffect(() => {
    if (!skeleton) return;
    const t = window.setTimeout(() => setLoading(false), reduce ? 0 : 750);
    return () => window.clearTimeout(t);
  }, [skeleton, reduce]);

  const ri = RANGES.findIndex((r) => r.key === range);
  const rangeInfo = RANGES[ri];
  const m = METRICS.find((x) => x.key === metric) ?? METRICS[0];
  const color = `var(--${accent})`;

  const shapes = useMemo(() => Object.fromEntries(METRICS.map((x, k) => [x.key, shapeFor(k * 1.7 + ri * 0.9 + 0.4)])) as Record<MetricKey, number[]>, [ri]);
  const shape = shapes[metric];
  const ys = shape.map((s) => H - (0.1 + s * 0.8) * H);
  const line = linePath(ys);
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const total = m.values[ri];
  const avg = m.kind === "sum" ? total / POINTS : total;
  const spread = m.kind === "sum" ? 0.9 : 0.16;
  const pointValue = (i: number) => avg * (1 - spread / 2 + shape[i] * spread);
  const pointLabel = (i: number) => {
    const t = rangeInfo.ticks;
    const f = i / (POINTS - 1);
    const seg = Math.min(t.length - 2, Math.floor(f * (t.length - 1)));
    return f * (t.length - 1) - seg < 0.5 ? t[seg] : t[seg + 1];
  };
  const yMax = Math.max(...shape.map((_, i) => pointValue(i)));

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    setHover(Math.max(0, Math.min(POINTS - 1, Math.round((rtl ? 1 - f : f) * (POINTS - 1)))));
  };
  const onChartKey = (e: KeyboardEvent) => {
    const i = hover ?? POINTS - 1;
    if (e.key === "ArrowRight") setHover(Math.min(POINTS - 1, i + 1));
    else if (e.key === "ArrowLeft") setHover(Math.max(0, i - 1));
    else if (e.key === "Home") setHover(0);
    else if (e.key === "End") setHover(POINTS - 1);
    else return;
    e.preventDefault();
  };

  const pad = dense ? "p-3 @3xl:p-4" : "p-4 @3xl:p-6";
  const gap = dense ? "gap-3" : "gap-4";
  const maxViews = PAGES[0].views;

  return (
    <div className={cn("@container relative flex h-full w-full overflow-hidden bg-background text-foreground", className)}>
      {/* Sidebar: icon rail on tablet, full on desktop */}
      <nav aria-label="Primary" className="hidden w-16 shrink-0 flex-col items-center gap-1 border-e bg-card py-4 @3xl:flex @5xl:w-60 @5xl:items-stretch @5xl:px-3">
        <div className="mb-4 flex items-center gap-2.5 px-0 @5xl:px-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card"><Zap className="size-5" aria-hidden /></span>
          <span className="hidden text-[15px] font-semibold tracking-tight @5xl:block">Pulse</span>
        </div>
        {NAV.map(({ label, icon: Icon }) => {
          const on = nav === label;
          return (
            <button key={label} type="button" onClick={() => setNav(label)} aria-current={on ? "page" : undefined} title={label} className={cn("group relative flex h-10 w-10 items-center justify-center gap-3 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @5xl:w-full @5xl:justify-start @5xl:px-3", on ? "text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground")}>
              {on && <motion.span layoutId="analytics-nav" transition={SPRING} className="absolute inset-0 rounded-xl bg-muted" />}
              <Icon className="relative size-[18px] shrink-0" aria-hidden />
              <span className="relative hidden @5xl:inline">{label}</span>
              <span className="sr-only @5xl:hidden">{label}</span>
            </button>
          );
        })}
        <div className="mt-auto hidden rounded-xl border bg-background p-3 @5xl:block">
          <p className="text-xs font-medium">Pro trial</p>
          <p className="mt-0.5 text-xs text-muted-foreground">9 days left. Keep realtime and unlimited history.</p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-[35%] rounded-full bg-primary" /></div>
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cn("flex shrink-0 items-center gap-3 border-b bg-background/80 backdrop-blur", dense ? "px-3 py-2 @3xl:px-4" : "px-4 py-3 @3xl:px-6")}>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight @3xl:text-lg">{nav}</h1>
            <p className="hidden truncate text-xs text-muted-foreground @md:block">acme.studio · {rangeInfo.long}</p>
          </div>
          <Tabs value={range} onChange={setRange} className="shrink-0" />
          <button type="button" aria-label="Search" className="hidden h-9 items-center gap-2 rounded-xl border bg-card px-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @5xl:flex">
            <Search className="size-4" aria-hidden /> Search <kbd className="ms-6 rounded border px-1.5 text-[10px] font-medium">⌘K</kbd>
          </button>
          <button type="button" aria-label="Notifications" className="relative hidden size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @md:flex">
            <Bell className="size-[18px]" aria-hidden />
            <span className="absolute end-2.5 top-2.5 size-2 rounded-full bg-primary ring-2 ring-background" />
          </button>
          <Avatar name="Maya Chen" className="hidden @3xl:flex" />
        </header>

        <main className={cn("min-h-0 flex-1 overflow-auto pb-24 @3xl:pb-6", pad)}>
          {nav !== "Overview" ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-2 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">{(() => { const I = NAV.find((n) => n.label === nav)?.icon ?? Activity; return <I className="size-5" aria-hidden />; })()}</span>
              <p className="text-sm font-medium">{nav} is on its way</p>
              <p className="max-w-64 text-xs text-muted-foreground">This demo only wires up the Overview. Jump back to see the numbers roll.</p>
              <button type="button" onClick={() => setNav("Overview")} className="mt-2 h-10 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Back to Overview</button>
            </div>
          ) : (
            <div className={cn("mx-auto flex max-w-6xl flex-col", gap)}>
              {/* KPI cards */}
              <section aria-label="Key metrics" className={cn("grid grid-cols-2 @5xl:grid-cols-4", gap)}>
                {METRICS.map((k, idx) => {
                  const on = k.key === metric;
                  const Icon = k.icon;
                  return (
                    <button key={k.key} type="button" aria-pressed={on} onClick={() => setMetric(k.key)} className={cn("group relative flex flex-col gap-2 rounded-2xl border bg-card text-start shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", dense ? "p-3" : "p-3.5 @3xl:p-4")}>
                      {on && <motion.span layoutId="kpi-ring" transition={SPRING} className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-primary/70" />}
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Icon className="size-3.5" aria-hidden />{k.label}</span>
                        {!loading && <Delta value={k.deltas[ri]} invert={k.invert} />}
                      </div>
                      {loading ? (
                        <><Skeleton className="h-7 w-24" /><Skeleton className="h-8 w-full" /></>
                      ) : (
                        <>
                          <RollNumber text={k.fmt(k.values[ri])} className="text-xl font-semibold tracking-tight @3xl:text-2xl" />
                          <Sparkline ys={shapes[k.key]} active={on} />
                        </>
                      )}
                      <span className="sr-only">{idx + 1} of {METRICS.length}</span>
                    </button>
                  );
                })}
              </section>

              {/* Chart */}
              <section aria-label={`${m.label} over time`} className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">{m.label}</h2>
                    <p className="text-xs text-muted-foreground">{rangeInfo.long}, {m.kind === "sum" ? "per interval" : "average"}</p>
                  </div>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2 rounded-full" style={{ background: color }} />vs. previous period</span>
                </div>
                {loading ? (
                  <Skeleton className="h-52 w-full @3xl:h-64" />
                ) : (
                  <div className="flex gap-2" dir="ltr">
                    <div aria-hidden className="flex h-52 flex-col justify-between pb-0 text-[10px] tabular-nums text-muted-foreground @3xl:h-64">
                      {[1, 0.75, 0.5, 0.25, 0].map((f) => <span key={f}>{m.kind === "sum" ? (yMax * f >= 1000 ? `${(yMax * f / 1000).toFixed(1)}k` : Math.round(yMax * f)) : m.fmt(yMax * f).replace(/ .*/, "")}</span>)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label={`${m.label} chart`}
                        aria-valuemin={0}
                        aria-valuemax={POINTS - 1}
                        aria-valuenow={hover ?? POINTS - 1}
                        aria-valuetext={`${pointLabel(hover ?? POINTS - 1)}: ${m.fmt(pointValue(hover ?? POINTS - 1))}`}
                        onPointerMove={onMove}
                        onPointerLeave={() => setHover(null)}
                        onKeyDown={onChartKey}
                        onBlur={() => setHover(null)}
                        className="relative h-52 cursor-crosshair touch-pan-y rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @3xl:h-64"
                      >
                        {[0, 25, 50, 75, 100].map((p) => <span key={p} aria-hidden className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: `${p}%` }} />)}
                        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                          <defs>
                            <linearGradient id={`fill-${accent}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.32 }} />
                              <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
                            </linearGradient>
                          </defs>
                          <motion.path initial={false} animate={{ d: area }} transition={{ type: "spring", stiffness: 120, damping: 22 }} fill={`url(#fill-${accent})`} />
                          <motion.path initial={false} animate={{ d: line }} transition={{ type: "spring", stiffness: 120, damping: 22 }} fill="none" strokeWidth={2.25} strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ stroke: color }} />
                        </svg>
                        {hover !== null && (
                          <>
                            <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-foreground/20" style={{ left: `${(hover / (POINTS - 1)) * 100}%` }} />
                            <span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-card" style={{ left: `${(hover / (POINTS - 1)) * 100}%`, top: `${(ys[hover] / H) * 100}%`, borderColor: color }} />
                            <div aria-hidden className="pointer-events-none absolute top-1 z-10 min-w-24 rounded-xl border bg-popover px-3 py-2 text-xs shadow-raised" style={{ left: `${(hover / (POINTS - 1)) * 100}%`, transform: `translateX(${hover > POINTS * 0.62 ? "calc(-100% - 12px)" : "12px"})` }}>
                              <p className="text-muted-foreground">{pointLabel(hover)}</p>
                              <p className="mt-0.5 text-sm font-semibold tabular-nums">{m.fmt(pointValue(hover))}</p>
                            </div>
                          </>
                        )}
                      </div>
                      <div aria-hidden className="mt-2 flex justify-between text-[10px] text-muted-foreground">
                        {rangeInfo.ticks.map((t) => <span key={t}>{t}</span>)}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              <div className={cn("grid grid-cols-1 @5xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]", gap)}>
                {/* Top pages */}
                <section aria-label="Top pages" className="overflow-hidden rounded-2xl border bg-card shadow-card">
                  <div className="flex items-center justify-between px-4 pb-2 pt-4 @3xl:px-5">
                    <h2 className="text-sm font-semibold">Top pages</h2>
                    <span className="text-xs text-muted-foreground">Views</span>
                  </div>
                  <ul className="pb-2">
                    {loading
                      ? Array.from({ length: 5 }, (_, i) => <li key={i} className="px-4 py-2.5 @3xl:px-5"><Skeleton className="h-9 w-full" /></li>)
                      : PAGES.map((p, i) => (
                          <motion.li key={p.path} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: reduce ? 0 : 0.04 * i }} onPointerEnter={() => setPageHover(i)} onPointerLeave={() => setPageHover(null)}>
                            <button type="button" onFocus={() => setPageHover(i)} onBlur={() => setPageHover(null)} className="relative flex min-h-12 w-full items-center gap-3 px-4 py-2 text-start transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 @3xl:px-5">
                              <span aria-hidden className="absolute inset-y-1.5 start-2 rounded-md bg-primary/8 transition-[width,opacity] duration-500" style={{ width: `calc(${(p.views / maxViews) * 100}% - 1rem)`, opacity: pageHover === i ? 1 : 0.55 }} />
                              <span className="relative min-w-0 flex-1 ps-2">
                                <span className="block truncate text-sm font-medium">{p.title}</span>
                                <span dir="ltr" className="block truncate text-start text-xs text-muted-foreground">{p.path}</span>
                              </span>
                              <span className="relative text-sm font-medium tabular-nums">{num(p.views)}</span>
                              <span className="relative hidden w-16 justify-end @md:flex"><Delta value={p.delta} /></span>
                            </button>
                          </motion.li>
                        ))}
                  </ul>
                </section>

                {/* Sources */}
                <section aria-label="Traffic sources" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                  <h2 className="text-sm font-semibold">Traffic sources</h2>
                  <p className="text-xs text-muted-foreground">Where visitors come from</p>
                  {loading ? (
                    <Skeleton className="mt-4 h-40 w-full" />
                  ) : (
                    <>
                      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" onPointerLeave={() => setSource(null)}>
                        {SOURCES.map((s, i) => (
                          <motion.span key={s.name} initial={reduce ? false : { width: 0 }} animate={{ width: `${s.share}%`, opacity: source === null || source === i ? 1 : 0.3 }} transition={{ ...SPRING, delay: reduce ? 0 : 0.05 * i }} onPointerEnter={() => setSource(i)} className="h-full" style={{ background: s.color }} />
                        ))}
                      </div>
                      <ul className="mt-3 flex flex-col">
                        {SOURCES.map((s, i) => (
                          <li key={s.name}>
                            <button type="button" onPointerEnter={() => setSource(i)} onPointerLeave={() => setSource(null)} onFocus={() => setSource(i)} onBlur={() => setSource(null)} className={cn("flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-sm transition-[background-color,opacity] hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", source !== null && source !== i && "opacity-50")}>
                              <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                              <span className="min-w-0 flex-1 truncate text-start">{s.name}</span>
                              <span className="text-xs tabular-nums text-muted-foreground">{num(s.visits)}</span>
                              <span className="w-9 text-end font-medium tabular-nums">{s.share}%</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Phone tab bar */}
      <nav aria-label="Primary" className="absolute inset-x-0 bottom-0 z-10 flex border-t bg-card/95 px-2 pb-4 pt-1.5 backdrop-blur @3xl:hidden">
        {NAV.slice(0, 4).map(({ label, icon: Icon }) => {
          const on = nav === label;
          return (
            <button key={label} type="button" onClick={() => setNav(label)} aria-current={on ? "page" : undefined} className={cn("relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "text-primary" : "text-muted-foreground")}>
              {on && <motion.span layoutId="analytics-tab" transition={SPRING} className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary" />}
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
