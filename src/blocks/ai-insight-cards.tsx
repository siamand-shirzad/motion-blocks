// AI insight cards: a pager of findings an agent surfaced, each with a small
// live SVG chart (area line, bars or a ring) that draws itself in when the page
// arrives. Swipe/drag the card, press the arrow keys (the pager is focusable),
// use the chevrons or tap the dots. Auto-advance is off unless `autoAdvance`
// (ms) is set, and pauses while hovered, focused or in a hidden tab. Charts are
// decorative (aria-hidden); the insight text carries the numbers.

import { useEffect, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type ChartKind = "line" | "bars" | "ring";
export type Insight = { id: string; kicker: string; title: string; body: string; value: string; delta: string; up: boolean; chart: ChartKind; data: number[]; tone: 1 | 2 | 3 | 4 };

export const SAMPLE_INSIGHTS: Insight[] = [
  { id: "i1", kicker: "Revenue", title: "Expansion is carrying the quarter", body: "Upsells from 12 accounts offset two churned seats.", value: "$48.2k", delta: "+12.4%", up: true, chart: "line", data: [12, 18, 15, 24, 22, 31, 38, 44], tone: 1 },
  { id: "i2", kicker: "Support", title: "Tuesday is your slowest reply day", body: "Median first response hits 3h 10m after the weekend queue.", value: "3h 10m", delta: "+22%", up: false, chart: "bars", data: [14, 22, 40, 18, 16, 9, 6], tone: 4 },
  { id: "i3", kicker: "Adoption", title: "Most trials activate in the first day", body: "73% of new workspaces ran an agent within 24 hours.", value: "73%", delta: "+5 pts", up: true, chart: "ring", data: [73], tone: 2 },
];

function Chart({ kind, data, tone }: { kind: ChartKind; data: number[]; tone: number }) {
  const color = `var(--chart-${tone})`;
  const W = 220, H = 64;
  if (kind === "ring") {
    const r = 26, c = 2 * Math.PI * r;
    return (
      <svg viewBox="0 0 72 72" className="size-16" aria-hidden>
        <circle cx={36} cy={36} r={r} fill="none" stroke="var(--muted)" strokeWidth={8} />
        <motion.circle cx={36} cy={36} r={r} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeDasharray={c} transform="rotate(-90 36 36)" initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - data[0] / 100) }} transition={{ type: "spring", stiffness: 60, damping: 18, delay: 0.1 }} />
      </svg>
    );
  }
  const max = Math.max(...data), min = kind === "line" ? Math.min(...data) * 0.7 : 0;
  const y = (v: number) => H - 6 - ((v - min) / (max - min || 1)) * (H - 14);
  if (kind === "bars") {
    const bw = W / data.length;
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full" aria-hidden style={{ direction: "ltr" }}>
        {data.map((v, i) => (
          <motion.rect key={i} x={i * bw + 5} width={bw - 10} rx={5} fill={color} fillOpacity={v === max ? 1 : 0.35} initial={{ y: H, height: 0 }} animate={{ y: y(v), height: H - y(v) }} transition={{ type: "spring", stiffness: 220, damping: 22, delay: i * 0.04 }} />
        ))}
      </svg>
    );
  }
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, y(v)] as const);
  const d = pts.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full overflow-visible" aria-hidden style={{ direction: "ltr" }}>
      <defs>
        <linearGradient id={`g-${tone}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={0.3} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <motion.path d={`${d} L${W} ${H} L0 ${H} Z`} fill={`url(#g-${tone})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4, duration: 0.5 }} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: "easeOut" }} />
      <motion.circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3.5} fill={color} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.8, type: "spring", stiffness: 500, damping: 18 }} />
    </svg>
  );
}

export type AiInsightCardsProps = {
  insights?: Insight[];
  /** Milliseconds between pages; 0 keeps it off. */
  autoAdvance?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiInsightCards({ insights = SAMPLE_INSIGHTS, autoAdvance = 0, corner = 20, sound = true, className }: AiInsightCardsProps) {
  const [[page, dir], setPage] = useState<[number, number]>([0, 1]);
  const [paused, setPaused] = useState(false);
  const n = insights.length;
  const go = (to: number, user = true) => {
    const t = ((to % n) + n) % n;
    if (t === page) return;
    if (user && sound) playSound("swipe");
    setPage([t, to > page || (page === n - 1 && t === 0) ? 1 : -1]);
  };

  useEffect(() => {
    if (!autoAdvance || paused || n < 2) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setPage(([p]) => [(p + 1) % n, 1]);
    }, autoAdvance);
    return () => window.clearInterval(id);
  }, [autoAdvance, paused, n]);

  const it = insights[page];
  const onEnd = (_: unknown, info: PanInfo) => {
    const rtl = document.dir === "rtl";
    const v = (rtl ? -1 : 1) * (info.offset.x + info.velocity.x * 0.2);
    if (v < -60) go(page + 1);
    else if (v > 60) go(page - 1);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    if (e.key === "ArrowRight") go(page + (rtl ? -1 : 1));
    else if (e.key === "ArrowLeft") go(page + (rtl ? 1 : -1));
    else return;
    e.preventDefault();
  };
  const arrow = "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Agent insights"
      tabIndex={0}
      onKeyDown={onKey}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      style={{ borderRadius: corner }}
      className={cn("w-full max-w-sm overflow-hidden border bg-card shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    >
      <div className="relative h-52 overflow-hidden">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={it.id}
            custom={dir}
            variants={{ in: (d: number) => ({ x: d * 60, opacity: 0 }), mid: { x: 0, opacity: 1 }, out: (d: number) => ({ x: d * -60, opacity: 0 }) }}
            initial="in"
            animate="mid"
            exit="out"
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.35}
            onDragEnd={onEnd}
            aria-live="polite"
            className="absolute inset-0 flex cursor-grab flex-col gap-2 p-5 active:cursor-grabbing"
          >
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: `var(--chart-${it.tone})` }} />{it.kicker}</span>
              <span className={cn("flex items-center gap-1 tabular-nums", it.up ? "text-success" : "text-destructive")}>
                {it.up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}{it.delta}
              </span>
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <div className="text-3xl font-semibold tabular-nums tracking-tight">{it.value}</div>
                <h3 className="mt-0.5 text-sm font-medium leading-snug">{it.title}</h3>
              </div>
              {it.chart === "ring" && <Chart kind={it.chart} data={it.data} tone={it.tone} />}
            </div>
            {it.chart !== "ring" && <Chart kind={it.chart} data={it.data} tone={it.tone} />}
            <p className="text-xs leading-relaxed text-muted-foreground">{it.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex items-center justify-between border-t px-2 py-1">
        <button type="button" aria-label="Previous insight" onClick={() => go(page - 1)} className={arrow}><ChevronLeft className="size-4 rtl:-scale-x-100" /></button>
        <div className="flex items-center">
          {insights.map((x, i) => (
            <button key={x.id} type="button" aria-label={`Show insight ${i + 1}: ${x.kicker}`} aria-current={i === page} onClick={() => go(i)} className="group flex size-10 items-center justify-center focus-visible:outline-none">
              <motion.span animate={{ width: i === page ? 20 : 6, opacity: i === page ? 1 : 0.4 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} className="h-1.5 rounded-full bg-foreground group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50" />
            </button>
          ))}
        </div>
        <button type="button" aria-label="Next insight" onClick={() => go(page + 1)} className={arrow}><ChevronRight className="size-4 rtl:-scale-x-100" /></button>
      </div>
    </div>
  );
}
