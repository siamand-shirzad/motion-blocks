// Date reel: a strip of days you swipe through like film. Drag or flick it and
// it coasts with momentum, then springs one day into the lens in the middle,
// where it grows and turns into a filled pill. The month above rolls as you
// cross into a new one, and a "Today" chip appears once you wander off and
// springs you back. Small dots under each day show how busy it is.
// Accessibility: the strip is a role="slider" whose aria-valuetext is the full
// date; ← → step a day, Page Up/Down a week, Home jumps to today. Swiping and the
// arrow keys mirror in RTL.

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type DateReelProps = {
  value?: Date;
  defaultValue?: Date;
  onChange?: (date: Date) => void;
  /** Days reachable before and after today. */
  pastDays?: number;
  futureDays?: number;
  /** Width of one day in px. */
  itemWidth?: number;
  /** Extra size of the day in the lens, in percent. */
  magnify?: number;
  /** How many things happen on a day (0–3), drawn as dots. */
  busyness?: (date: Date) => number;
  className?: string;
};

const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function Day({ i, pos, w, dir, magnify, date, active, dots }: { i: number; pos: MotionValue<number>; w: number; dir: number; magnify: number; date: Date; active: boolean; dots: number }) {
  const d = useTransform(pos, (p) => i - p / w);
  const x = useTransform(d, (r) => dir * r * w);
  const scale = useTransform(d, (r) => 1 + (magnify / 100) * Math.max(0, 1 - Math.abs(r)));
  const opacity = useTransform(d, (r) => Math.max(0.25, 1 - Math.max(0, Math.abs(r) - 1.5) * 0.22));
  return (
    <motion.div
      aria-hidden
      style={{ x, scale, opacity, width: w, marginInlineStart: -w / 2 }}
      className="absolute start-1/2 top-0 flex h-full flex-col items-center justify-center gap-0.5"
    >
      <span className={cn("text-[10px] font-medium tracking-wide uppercase transition-colors", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
        {date.toLocaleDateString("en-US", { weekday: "short" })}
      </span>
      <span className={cn("text-base font-semibold tabular-nums transition-colors", active ? "text-primary-foreground" : "text-foreground")}>{date.getDate()}</span>
      <span className="flex h-1 gap-0.5">
        {Array.from({ length: dots }, (_, k) => (
          <span key={k} className={cn("size-1 rounded-full transition-colors", active ? "bg-primary-foreground/80" : "bg-primary/60")} />
        ))}
      </span>
    </motion.div>
  );
}

const sampleBusyness = (d: Date) => (d.getDate() * 7 + d.getMonth() * 3) % 5 === 0 ? 0 : ((d.getDate() * 5) % 4);

export function DateReel({
  value: controlled,
  defaultValue,
  onChange,
  pastDays = 30,
  futureDays = 90,
  itemWidth = 52,
  magnify = 14,
  busyness = sampleBusyness,
  className,
}: DateReelProps) {
  const [today] = useState(() => day0(new Date()));
  const first = addDays(today, -pastDays);
  const count = pastDays + futureDays + 1;
  const [inner, setInner] = useState(() => day0(defaultValue ?? today));
  const selected = day0(controlled ?? inner);
  const index = Math.max(0, Math.min(count - 1, Math.round((selected.getTime() - first.getTime()) / 864e5)));
  const w = itemWidth;
  const pos = useMotionValue(index * w);
  const [center, setCenter] = useState(index);
  useMotionValueEvent(pos, "change", (p) => {
    const c = Math.max(0, Math.min(count - 1, Math.round(p / w)));
    setCenter((prev) => (prev === c ? prev : c));
  });
  const el = useRef<HTMLDivElement>(null);
  const [dir, setDir] = useState(1);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const settled = useRef(index);
  const lastSize = useRef(w);
  const live = useRef({ onChange, first, count });
  live.current = { onChange, first, count };
  const drag = useRef<{ id: number; startX: number; startP: number; moved: boolean; samples: { x: number; t: number }[] } | null>(null);

  useLayoutEffect(() => {
    if (el.current) setDir(getComputedStyle(el.current).direction === "rtl" ? -1 : 1);
  }, []);

  const select = (i: number, velocity = 0) => {
    const idx = Math.max(0, Math.min(live.current.count - 1, i));
    anim.current?.stop();
    settled.current = idx;
    anim.current = animate(pos, idx * w, { type: "spring", stiffness: 260, damping: 32, velocity });
    const date = addDays(live.current.first, idx);
    setInner(date);
    live.current.onChange?.(date);
  };

  useEffect(() => {
    // A new row size: jump straight to the same item at the new spacing.
    if (lastSize.current !== w) {
      lastSize.current = w;
      anim.current?.stop();
      settled.current = index;
      pos.set(index * w);
      return;
    }
    if (drag.current) return;
    if (index === settled.current) {
      return;
    }
    settled.current = index;
    anim.current?.stop();
    anim.current = animate(pos, index * w, { type: "spring", stiffness: 260, damping: 32 });
  }, [index, w, pos]);
  useEffect(() => () => anim.current?.stop(), []);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY) && !e.shiftKey) return; // let the page scroll vertically
      e.preventDefault();
      acc += (e.deltaX || e.deltaY) * (getComputedStyle(node).direction === "rtl" ? -1 : 1);
      if (Math.abs(acc) < 24) return;
      const step = Math.sign(acc);
      acc = 0;
      select(settled.current + step);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
    // select only reads refs; rebinding per day width is enough.
  }, [w]);

  const max = (count - 1) * w;
  const rubber = (p: number) => (p < 0 ? p * 0.3 : p > max ? max + (p - max) * 0.3 : p);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, startP: pos.get(), moved: false, samples: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    d.samples = [...d.samples.slice(-5), { x: e.clientX, t: e.timeStamp }];
    pos.set(rubber(d.startP - dir * dx));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      select(settled.current + Math.round(((e.clientX - (rect.left + rect.width / 2)) * dir) / w));
      return;
    }
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    const velocity = (-dir * (b.x - a.x) * 1000) / Math.max(1, b.t - a.t);
    select(Math.round((pos.get() + velocity * 0.22) / w), velocity);
  };

  const centerDate = addDays(first, center);
  const monthKey = centerDate.getFullYear() * 12 + centerDate.getMonth();
  const todayIndex = pastDays;
  const [lastMonthKey, setLastMonthKey] = useState(monthKey);
  const [rollDir, setRollDir] = useState(1);
  if (monthKey !== lastMonthKey) {
    setRollDir(monthKey > lastMonthKey ? 1 : -1);
    setLastMonthKey(monthKey);
  }
  // Only render the days near the lens; the rest are off-screen.
  const reach = 9;
  const from = Math.max(0, center - reach);
  const to = Math.min(count - 1, center + reach);

  return (
    <div className={cn("flex w-full max-w-80 flex-col gap-2", className)}>
      <div className="flex h-9 items-center justify-between gap-2 px-1">
        <div className="relative h-5 overflow-hidden text-sm font-semibold">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={monthKey}
              initial={{ y: rollDir * 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -rollDir * 16, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="block whitespace-nowrap"
            >
              {centerDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </motion.span>
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {Math.abs(center - todayIndex) > 2 && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => select(todayIndex)}
              className="inline-flex h-8 items-center rounded-full border bg-card px-3 text-xs font-medium shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Today
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <div
        ref={el}
        role="slider"
        tabIndex={0}
        aria-label="Day"
        aria-valuemin={0}
        aria-valuemax={count - 1}
        aria-valuenow={index}
        aria-valuetext={selected.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        onKeyDown={(e) => {
          const fwd = dir === 1 ? "ArrowRight" : "ArrowLeft";
          const back = dir === 1 ? "ArrowLeft" : "ArrowRight";
          if (e.key === fwd) select(settled.current + 1);
          else if (e.key === back) select(settled.current - 1);
          else if (e.key === "PageDown") select(settled.current + 7);
          else if (e.key === "PageUp") select(settled.current - 7);
          else if (e.key === "Home") select(todayIndex);
          else return;
          e.preventDefault();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          if (!drag.current) return;
          drag.current = null;
          select(Math.round(pos.get() / w));
        }}
        className="relative h-20 w-full cursor-grab touch-pan-y overflow-hidden rounded-2xl border bg-card shadow-card select-none [mask-image:linear-gradient(to_right,transparent,black_18%,black_82%,transparent)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        <div
          aria-hidden
          className="absolute start-1/2 top-1/2 h-16 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-primary shadow-raised rtl:translate-x-1/2"
          style={{ width: w * (1 + magnify / 100) - 2 }}
        />
        {Array.from({ length: to - from + 1 }, (_, k) => {
          const i = from + k;
          const date = addDays(first, i);
          return <Day key={i} i={i} pos={pos} w={w} dir={dir} magnify={magnify} date={date} active={i === center} dots={Math.max(0, Math.min(3, busyness(date)))} />;
        })}
      </div>
    </div>
  );
}
