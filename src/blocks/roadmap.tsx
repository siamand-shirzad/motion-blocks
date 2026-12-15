// Roadmap: a compact Gantt timeline. Drag a bar along the months to reschedule
// it; while you drag, a tag shows the months it would cover, and on release it
// springs onto the nearest month (or half month). Each bar is a slider for
// assistive tech (aria-valuetext reads "Feb to Apr"): ← / → move it a step,
// Home / End send it to either end. A line marks today. Timelines read left to
// right in every language, so the chart stays dir="ltr" inside RTL pages.

import { useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type RoadmapItem = { id: string; title: string; start: number; length: number; progress?: number; tone?: 1 | 2 | 3 | 4 | 5 };

export type RoadmapProps = {
  items?: RoadmapItem[];
  months?: string[];
  onChange?: (items: RoadmapItem[]) => void;
  /** Where bars settle: whole months, half months, or anywhere. */
  snap?: "month" | "half" | "off";
  /** How lively a bar lands, 0 to 100. */
  bounce?: number;
  /** Position of the today line, in months from the start; negative hides it. */
  today?: number;
  className?: string;
};

const DEFAULT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const DEFAULT_ITEMS: RoadmapItem[] = [
  { id: "ds", title: "Design system v2", start: 0, length: 2, progress: 80, tone: 1 },
  { id: "beta", title: "Mobile beta", start: 1, length: 3, progress: 35, tone: 4 },
  { id: "billing", title: "Billing revamp", start: 3, length: 2, progress: 0, tone: 3 },
  { id: "api", title: "Public API", start: 4, length: 2, progress: 0, tone: 2 },
];
const ROW = 46;

function Bar({
  item,
  unit,
  count,
  months,
  step,
  bounce,
  onSet,
}: {
  item: RoadmapItem;
  unit: number;
  count: number;
  months: string[];
  step: number;
  bounce: number;
  onSet: (start: number) => void;
}) {
  const x = useMotionValue(item.start * unit);
  const [drag, setDrag] = useState<number | null>(null);
  const maxStart = count - item.length;
  // Follow a change of scale (resize) without fighting the settle spring.
  const startRef = useRef(item.start);
  startRef.current = item.start;
  useLayoutEffect(() => {
    x.jump(startRef.current * unit);
  }, [unit, x]);

  const settleTo = (start: number) => {
    const s = Math.max(0, Math.min(maxStart, step ? Math.round(start / step) * step : start));
    animate(x, s * unit, { type: "spring", stiffness: 520, damping: Math.max(12, 40 - bounce * 0.28) });
    onSet(s);
  };
  const span = (s: number) => {
    const a = months[Math.max(0, Math.min(count - 1, Math.floor(s + 0.001)))];
    const b = months[Math.max(0, Math.min(count - 1, Math.ceil(s + item.length - 0.001) - 1))];
    return a === b ? a : `${a} to ${b}`;
  };
  const tone = `var(--chart-${item.tone ?? 1})`;
  const keyStep = step || 0.25;

  return (
    <motion.div
      role="slider"
      tabIndex={0}
      aria-label={item.title}
      aria-valuemin={0}
      aria-valuemax={maxStart}
      aria-valuenow={item.start}
      aria-valuetext={span(item.start)}
      drag="x"
      dragMomentum={false}
      dragElastic={0.06}
      dragConstraints={{ left: 0, right: maxStart * unit }}
      onDragStart={() => setDrag(item.start)}
      onDrag={() => setDrag(x.get() / unit)}
      onDragEnd={() => {
        setDrag(null);
        settleTo(x.get() / unit);
      }}
      onKeyDown={(e) => {
        const to =
          e.key === "ArrowRight" ? item.start + keyStep : e.key === "ArrowLeft" ? item.start - keyStep : e.key === "Home" ? 0 : e.key === "End" ? maxStart : null;
        if (to === null) return;
        e.preventDefault();
        settleTo(to);
      }}
      whileDrag={{ scale: 1.03, zIndex: 10 }}
      style={{
        x,
        width: item.length * unit - 4,
        background: `color-mix(in oklch, ${tone} 16%, var(--card))`,
        borderColor: `color-mix(in oklch, ${tone} 50%, var(--border))`,
      }}
      className={cn(
        "absolute start-0.5 top-[3px] flex h-10 cursor-grab touch-pan-y select-none items-center overflow-visible rounded-lg border px-2 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        drag !== null ? "shadow-raised" : "shadow-card",
      )}
    >
      <span className="absolute inset-y-0 start-0 rounded-lg" style={{ width: `${item.progress ?? 0}%`, background: `color-mix(in oklch, ${tone} 28%, transparent)` }} aria-hidden />
      <span className="relative truncate text-xs font-medium">{item.title}</span>
      {drag !== null && (
        <motion.span
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute -top-6 start-0 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 text-[10px] font-medium text-background shadow-card"
        >
          {span(drag)}
        </motion.span>
      )}
    </motion.div>
  );
}

export function Roadmap({ items = DEFAULT_ITEMS, months = DEFAULT_MONTHS, onChange, snap = "month", bounce = 40, today = 1.4, className }: RoadmapProps) {
  const [list, setList] = useState(items);
  const [width, setWidth] = useState(300);
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const count = months.length;
  const unit = width / count;
  const step = snap === "month" ? 1 : snap === "half" ? 0.5 : 0;
  const set = (id: string, start: number) => {
    const next = list.map((it) => (it.id === id ? { ...it, start } : it));
    setList(next);
    onChange?.(next);
  };

  return (
    <div dir="ltr" className={cn("w-80 rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div ref={track} className="relative">
        <div className="grid text-[10px] font-medium text-muted-foreground" style={{ gridTemplateColumns: `repeat(${count}, 1fr)` }} aria-hidden>
          {months.map((m) => (
            <span key={m} className="border-s ps-1 pb-1">{m}</span>
          ))}
        </div>
        <div className="relative" role="group" aria-label="Roadmap" style={{ height: list.length * ROW }}>
          {/* Month gridlines */}
          <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${count}, 1fr)` }} aria-hidden>
            {months.map((m) => (
              <span key={m} className="border-s border-dashed" />
            ))}
          </div>
          {today >= 0 && today <= count && (
            <div className="pointer-events-none absolute -top-5 bottom-0 z-20 w-px bg-primary" style={{ left: today * unit }} aria-hidden>
              <span className="absolute -top-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary" />
            </div>
          )}
          {list.map((item, r) => (
            <div key={item.id} className="absolute inset-x-0" style={{ top: r * ROW, height: ROW }}>
              <Bar item={item} unit={unit} count={count} months={months} step={step} bounce={bounce} onSet={(s) => set(item.id, s)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
