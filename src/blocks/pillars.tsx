// Pillars: a bar chart built from little 3D columns, each with a lit top and
// a shaded side. Hovering (or focusing) a pillar makes it rise a touch on a
// spring, pops its value above it and lets the others settle back and fade,
// so one figure reads at a time. Each pillar is a real button labelled with
// its day and value, so Tab and the arrow keys walk the set. The faces are
// shaded from the theme's chart colour with relative colour syntax. The row
// runs from the inline start, so it mirrors in RTL; numbers stay LTR.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type PillarDatum = { label: string; value: number };

export type PillarsProps = {
  data?: PillarDatum[];
  /** Depth of the 3D sides in px. */
  depth?: number;
  /** Gap between pillars in px. */
  gap?: number;
  /** How much the hovered pillar rises, 0–100. */
  rise?: number;
  /** How lively the motion is, 0–100. */
  bounce?: number;
  format?: (v: number) => string;
  height?: number;
  className?: string;
};

const DEFAULT_DATA: PillarDatum[] = [
  { label: "Mon", value: 4820 },
  { label: "Tue", value: 6130 },
  { label: "Wed", value: 5410 },
  { label: "Thu", value: 7290 },
  { label: "Fri", value: 6640 },
  { label: "Sat", value: 3180 },
  { label: "Sun", value: 2950 },
];

const defaultFormat = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

function Pillar({ w, d, h, H, color, stiffness, damping }: { w: number; d: number; h: number; H: number; color: string; stiffness: number; damping: number }) {
  const sh = useSpring(0, { stiffness, damping });
  useEffect(() => sh.set(h), [h, sh]);
  const top = useTransform(sh, (v) => H - v);
  const front = useTransform(top, (y) => `M0,${y}H${w}V${H}H0Z`);
  const side = useTransform(top, (y) => `M${w},${y}L${w + d},${y - d}V${H - d}L${w},${H}Z`);
  const lid = useTransform(top, (y) => `M0,${y}L${d},${y - d}H${w + d}L${w},${y}Z`);
  return (
    <svg width={w + d} height={H} className="block overflow-visible">
      <motion.path d={side} style={{ fill: `oklch(from ${color} calc(l - 0.14) c h)` }} />
      <motion.path d={front} style={{ fill: color }} />
      <motion.path d={lid} style={{ fill: `oklch(from ${color} calc(l + 0.1) calc(c * 0.8) h)` }} />
    </svg>
  );
}

export function Pillars({ data = DEFAULT_DATA, depth = 8, gap = 10, rise = 40, bounce = 45, format = defaultFormat, height = 150, className }: PillarsProps) {
  const [active, setActive] = useState<number | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = data.length;
  const w = Math.max(8, (width - gap * (n - 1)) / n - depth);
  const max = Math.max(...data.map((p) => p.value));
  const room = 26; // space above the tallest pillar for its value bubble
  const H = height;
  const usable = H - room - depth;
  const stiffness = 320;
  const damping = 30 - bounce * 0.2;
  const total = data.reduce((s, p) => s + p.value, 0);

  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const next = e.key === (rtl ? "ArrowLeft" : "ArrowRight") ? i + 1 : e.key === (rtl ? "ArrowRight" : "ArrowLeft") ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const btn = row.current?.querySelectorAll("button")[Math.max(0, Math.min(n - 1, next))];
    btn?.focus();
  };

  return (
    <div className={cn("w-full max-w-md", className)}>
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-xs text-muted-foreground">{active === null ? "This week" : data[active].label}</span>
        <span dir="ltr" className="text-lg font-semibold tabular-nums">
          {(active === null ? total : data[active].value).toLocaleString("en-US")}
        </span>
        <span className="text-xs text-muted-foreground">visitors</span>
      </div>
      <div ref={row} className="flex items-end" style={{ gap }} onPointerLeave={() => setActive(null)}>
        {data.map((p, i) => {
          const on = active === i;
          const dim = active !== null && !on;
          const h = Math.max(4, (p.value / max) * usable) + (on ? (rise / 100) * 18 : 0) - (dim ? 4 : 0);
          return (
            <button
              key={p.label}
              type="button"
              aria-label={`${p.label}: ${p.value.toLocaleString("en-US")}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onKeyDown={onKey(i)}
              className="relative flex min-w-0 flex-col items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <AnimatePresence>
                {on && (
                  <motion.span
                    dir="ltr"
                    className="absolute z-10 rounded-md bg-foreground px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-background shadow-raised"
                    style={{ bottom: h + depth + 20 + 6 }}
                    initial={{ opacity: 0, y: 6, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.9 }}
                    transition={{ type: "spring", stiffness: 600, damping: 26 }}
                  >
                    {format(p.value)}
                  </motion.span>
                )}
              </AnimatePresence>
              <motion.div animate={{ opacity: dim ? 0.4 : 1 }} transition={{ duration: 0.2 }}>
                <Pillar w={w} d={depth} h={h} H={H} color={on ? "var(--primary)" : "var(--chart-1)"} stiffness={stiffness} damping={damping} />
              </motion.div>
              <span className={cn("mt-1.5 h-[14px] text-[10px] leading-none", on ? "font-medium text-foreground" : "text-muted-foreground")} style={{ width: w + depth }}>
                {p.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
