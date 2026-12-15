// Market chart: a stock price line over a soft gradient, with range tabs
// (1D, 1W, 1M, 1Y). Sliding a pointer across scrubs a dot along the line: the
// headline price and change follow it, the part of the line after the cursor
// dims, and everything turns green or red by whether that point is above or
// below where the range opened. Switching range morphs the line into the new
// series. The plot is focusable (arrow keys scrub, Home/End jump) and the
// reading is announced; the range picker is a real tablist. The plot stays
// left-to-right in RTL because time does.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/cn";

export type MarketRange = "1D" | "1W" | "1M" | "1Y";

export type MarketChartProps = {
  symbol?: string;
  name?: string;
  defaultRange?: MarketRange;
  /** Line thickness in px. */
  strokeWidth?: number;
  /** Dashed line at the range's opening price. */
  showBaseline?: boolean;
  /** Small volume bars along the bottom. */
  showVolume?: boolean;
  /** Dim the line after the cursor while scrubbing. */
  dimAhead?: boolean;
  height?: number;
  className?: string;
};

const RANGES: MarketRange[] = ["1D", "1W", "1M", "1Y"];
const POINTS = 64;
const H_PAD = 4;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** A gently trending random walk, the same every time for a given range. */
function series(range: MarketRange) {
  const cfg = { "1D": [11, 0.004, 0.0004], "1W": [23, 0.008, 0.0012], "1M": [37, 0.012, -0.0018], "1Y": [53, 0.02, 0.004] }[range];
  const rand = seeded(cfg[0]);
  let p = 182.4;
  const out: { price: number; volume: number }[] = [];
  for (let i = 0; i < POINTS; i++) {
    p *= 1 + cfg[2] + (rand() - 0.5) * 2 * cfg[1];
    out.push({ price: p, volume: 0.25 + rand() * 0.75 });
  }
  return out;
}

function labelFor(range: MarketRange, i: number) {
  const now = new Date(2026, 11, 16, 16, 0);
  const t = new Date(now);
  const back = POINTS - 1 - i;
  if (range === "1D") {
    t.setHours(9, 30 + Math.round((390 / (POINTS - 1)) * i));
    return t.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  const days = { "1W": 7, "1M": 30, "1Y": 365 }[range];
  t.setDate(now.getDate() - Math.round((back / (POINTS - 1)) * days));
  return t.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(range === "1Y" ? { year: "numeric" } : {}) });
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function MarketChart({
  symbol = "ACME",
  name = "Acme Robotics",
  defaultRange = "1M",
  strokeWidth = 2,
  showBaseline = true,
  showVolume = true,
  dimAhead = true,
  height = 150,
  className,
}: MarketChartProps) {
  const uid = useId().replace(/:/g, "");
  const [range, setRange] = useState<MarketRange>(defaultRange);
  useEffect(() => setRange(defaultRange), [defaultRange]);
  const data = useMemo(() => series(range), [range]);
  const [box, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);

  const volH = showVolume ? 18 : 0;
  const plotH = height - volH - 8;
  const prices = data.map((d) => d.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const x = (i: number) => H_PAD + ((width - H_PAD * 2) * i) / (POINTS - 1);
  const y = (p: number) => 6 + (plotH - 12) * (1 - (p - lo) / (hi - lo || 1));
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.price).toFixed(1)}`).join("");
  const area = `${line}L${x(POINTS - 1)},${plotH}L${x(0)},${plotH}Z`;

  const idx = active ?? POINTS - 1;
  const open = data[0].price;
  const price = data[idx].price;
  const change = price - open;
  const pct = (change / open) * 100;
  const up = change >= 0;
  const color = up ? "var(--success)" : "var(--destructive)";
  const engaged = active !== null;

  const scrub = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - H_PAD) / (r.width - H_PAD * 2)) * (POINTS - 1));
    setActive(Math.max(0, Math.min(POINTS - 1, i)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 8 : 1;
    const map: Record<string, number> = { ArrowRight: idx + step, ArrowLeft: idx - step, Home: 0, End: POINTS - 1 };
    if (e.key in map) {
      e.preventDefault();
      setActive(Math.max(0, Math.min(POINTS - 1, map[e.key])));
    } else if (e.key === "Escape") setActive(null);
  };

  return (
    <div className={cn("w-full max-w-md", className)}>
      <div className="mb-3 flex items-start gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{symbol}</span> · {name}
          </div>
          <div dir="ltr" className="mt-0.5 text-start text-2xl font-semibold tabular-nums tracking-tight">
            {usd(price)}
          </div>
          <div dir="ltr" className="flex items-center gap-1 text-xs font-medium tabular-nums" style={{ color }}>
            {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            {up ? "+" : "−"}
            {usd(Math.abs(change))} ({up ? "+" : "−"}
            {Math.abs(pct).toFixed(2)}%)
          </div>
          <div className="h-4 truncate whitespace-nowrap text-[11px] text-muted-foreground">{engaged ? labelFor(range, idx) : range === "1D" ? "Today" : `Past ${range}`}</div>
        </div>
        <div role="tablist" aria-label="Range" className="ms-auto flex shrink-0 rounded-lg bg-muted p-0.5">
          {RANGES.map((r) => (
            <button
              key={r}
              role="tab"
              type="button"
              aria-selected={r === range}
              onClick={() => {
                setRange(r);
                setActive(null);
              }}
              className="relative h-8 w-9 rounded-md text-[11px] font-medium text-muted-foreground outline-none transition-colors before:absolute before:-inset-x-0.5 before:-inset-y-1 before:content-[''] aria-selected:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {r === range && <motion.span layoutId={`${uid}-tab`} className="absolute inset-0 rounded-md bg-card shadow-card" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
              <span className="relative">{r}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        ref={box}
        dir="ltr"
        tabIndex={0}
        role="img"
        aria-label={`${symbol} price chart, ${range}. ${engaged ? labelFor(range, idx) : "Latest"}: ${usd(price)}, ${up ? "up" : "down"} ${Math.abs(pct).toFixed(2)}%. Use arrow keys to scrub.`}
        className="rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onKeyDown={onKey}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setActive(null);
        }}
      >
        <svg width={width} height={height} className="block cursor-crosshair touch-pan-y select-none" onPointerMove={scrub} onPointerDown={scrub} onPointerLeave={() => setActive(null)}>
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
            <clipPath id={`${uid}-past`}>
              <motion.rect y={0} height={height} initial={false} animate={{ width: engaged && dimAhead ? x(idx) : width }} transition={{ type: "spring", stiffness: 600, damping: 45 }} />
            </clipPath>
          </defs>

          {showBaseline && <line x1={0} x2={width} y1={y(open)} y2={y(open)} stroke="var(--muted-foreground)" strokeOpacity={0.5} strokeDasharray="2 4" />}

          <motion.path initial={false} animate={{ d: area }} transition={{ type: "spring", stiffness: 160, damping: 24 }} fill={`url(#${uid}-fill)`} clipPath={`url(#${uid}-past)`} style={{ transition: "fill 300ms" }} />
          {/* The full line, faint, then the travelled part on top in full colour. */}
          <motion.path initial={false} animate={{ d: line }} transition={{ type: "spring", stiffness: 160, damping: 24 }} fill="none" stroke="var(--muted-foreground)" strokeOpacity={engaged && dimAhead ? 0.35 : 0} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <motion.path
            initial={false}
            animate={{ d: line, stroke: color }}
            transition={{ type: "spring", stiffness: 160, damping: 24 }}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            strokeLinecap="round"
            clipPath={`url(#${uid}-past)`}
          />

          {showVolume &&
            data.map((d, i) => (
              <motion.rect
                key={i}
                x={x(i) - 1.5}
                width={3}
                rx={1}
                initial={false}
                animate={{ y: height - d.volume * volH, height: d.volume * volH, opacity: engaged ? (i === idx ? 0.9 : 0.25) : 0.35 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                fill={i === idx && engaged ? color : "var(--muted-foreground)"}
              />
            ))}

          <AnimatePresence>
            {(engaged || focused) && (
              <motion.g key="cursor" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.line y1={0} y2={plotH} stroke="var(--foreground)" strokeOpacity={0.2} initial={false} animate={{ x1: x(idx), x2: x(idx) }} transition={{ type: "spring", stiffness: 700, damping: 45 }} />
                <motion.circle r={9} fill={color} fillOpacity={0.18} initial={false} animate={{ cx: x(idx), cy: y(price) }} transition={{ type: "spring", stiffness: 700, damping: 45 }} />
                <motion.circle r={4} fill={color} stroke="var(--card)" strokeWidth={2} initial={false} animate={{ cx: x(idx), cy: y(price) }} transition={{ type: "spring", stiffness: 700, damping: 45 }} />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      </div>
      <span className="sr-only" aria-live="polite">
        {focused ? `${engaged ? labelFor(range, idx) : "Latest"}: ${usd(price)}, ${up ? "up" : "down"} ${Math.abs(pct).toFixed(2)}%` : ""}
      </span>
    </div>
  );
}
