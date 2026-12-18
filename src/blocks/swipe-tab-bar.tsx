// Swipe tab bar: a tab strip wider than its frame. Drag the bar and it follows
// your hand, rubber-banding past the first and last tab, then settles with the
// tab under the middle selected. Swipe the page and the next section slides in
// from that side while the bar scrolls to keep up. A short press still selects.
// Arrow keys, Home and End move one tab, mirrored in RTL. Reduced motion snaps.

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type SwipeTab = { id: string; label: string; lines: string[] };

export type SwipeTabBarProps = {
  tabs?: SwipeTab[];
  /** Spring liveliness, 0 (crisp) to 100. */
  bounce?: number;
  className?: string;
};

const TABS: SwipeTab[] = [
  { id: "today", label: "Today", lines: ["Harbor delivery · 11:30", "Cycle count, aisle 4", "Call Westbrook before noon"] },
  { id: "orders", label: "Orders", lines: ["#4821 Westbrook Builders", "#4820 Harbor Lofts", "#4819 Linden Street"] },
  { id: "stock", label: "Stock", lines: ["12.5 mm board · low", "60 mm stud · ok", "Joint compound · 8 pails"] },
  { id: "invoices", label: "Invoices", lines: ["INV-2048 open", "INV-2046 paid", "INV-2033 overdue"] },
  { id: "dispatch", label: "Dispatch", lines: ["Truck 221 at dock 2", "Gate code 4418", "Pickup window 14:00"] },
  { id: "people", label: "People", lines: ["Maya · on the dock", "Jonas · quoting", "Priya · site visit"] },
];

type Flight = { stop: () => void };

export function SwipeTabBar({ tabs = TABS, bounce = 32, className }: SwipeTabBarProps) {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const flights = useRef<Flight[]>([]);
  const stripX = useMotionValue(0);
  const pageX = useMotionValue(0);
  const [index, setIndex] = useState(0);
  const [mark, setMark] = useState({ x: 0, w: 0 });
  const [status, setStatus] = useState("");
  const suppress = useRef(false);
  const drag = useRef<
    | { kind: "bar"; id: number; sx: number; x0: number; moved: boolean; lastX: number; lastT: number; vx: number; locked: boolean | null }
    | { kind: "page"; id: number; sx: number; sy: number; x0: number; moved: boolean; lastX: number; lastT: number; vx: number; locked: boolean | null }
    | null
  >(null);

  const spring = reduced
    ? { duration: 0.12 }
    : { type: "spring" as const, stiffness: 420 + bounce * 2, damping: Math.round(34 - bounce * 0.14) };

  const stop = () => {
    flights.current.forEach((f) => f.stop());
    flights.current = [];
  };
  const track = (run: Flight) => {
    flights.current.push(run);
  };

  const metrics = () => {
    const view = bar.current;
    const row = strip.current;
    const rtl = view ? getComputedStyle(view).direction === "rtl" : false;
    const overflow = view && row ? Math.max(0, row.scrollWidth - view.clientWidth) : 0;
    return {
      rtl,
      width: page.current?.clientWidth ?? view?.clientWidth ?? 1,
      min: rtl ? 0 : -overflow,
      max: rtl ? overflow : 0,
    };
  };

  const rubber = (value: number, min: number, max: number) => {
    if (value < min) return min - (min - value) * 0.28;
    if (value > max) return max + (value - max) * 0.28;
    return value;
  };

  const centerFor = (i: number) => {
    const view = bar.current;
    const tab = tabRefs.current[i];
    if (!view || !tab) return stripX.get();
    const viewRect = view.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const delta = viewRect.left + viewRect.width / 2 - (tabRect.left + tabRect.width / 2);
    const { min, max } = metrics();
    return Math.min(max, Math.max(min, stripX.get() + delta));
  };

  const placeMark = (i: number) => {
    const tab = tabRefs.current[i];
    if (!tab) return;
    setMark({ x: tab.offsetLeft, w: tab.offsetWidth });
  };

  const go = (next: number, immediate = false) => {
    const i = Math.max(0, Math.min(tabs.length - 1, next));
    const { rtl, width } = metrics();
    const target = (rtl ? 1 : -1) * i * width;
    const stripTarget = centerFor(i);
    setIndex(i);
    setStatus(tabs[i] ? `${tabs[i].label} selected` : "");
    placeMark(i);
    stop();
    if (reduced || immediate) {
      pageX.set(target);
      stripX.set(stripTarget);
      return;
    }
    track(animate(pageX, target, spring));
    track(animate(stripX, stripTarget, spring));
  };

  useLayoutEffect(() => {
    placeMark(index);
    const { rtl, width } = metrics();
    pageX.set((rtl ? 1 : -1) * index * width);
    stripX.set(centerFor(index));
    // Mount and resize only; later moves go through go().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onBarDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    stop();
    drag.current = { kind: "bar", id: e.pointerId, sx: e.clientX, x0: stripX.get(), moved: false, lastX: e.clientX, lastT: e.timeStamp, vx: 0, locked: null };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPageDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea")) return;
    stop();
    drag.current = { kind: "page", id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: pageX.get(), moved: false, lastX: e.clientX, lastT: e.timeStamp, vx: 0, locked: null };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const dt = Math.max(1, e.timeStamp - g.lastT);
    g.vx = (e.clientX - g.lastX) / dt;
    g.lastX = e.clientX;
    g.lastT = e.timeStamp;
    if (g.kind === "bar") {
      const dx = e.clientX - g.sx;
      if (g.locked === null && Math.abs(dx) > 6) g.locked = true;
      if (!g.locked) return;
      if (Math.abs(dx) > 8) g.moved = true;
      const { min, max } = metrics();
      stripX.set(reduced ? g.x0 : rubber(g.x0 + dx, min, max));
      return;
    }
    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    if (g.locked === null && Math.hypot(dx, dy) > 8) g.locked = Math.abs(dx) > Math.abs(dy);
    if (!g.locked) return;
    if (Math.abs(dx) > 8) g.moved = true;
    const { rtl, width } = metrics();
    const sign = rtl ? 1 : -1;
    const min = sign < 0 ? sign * (tabs.length - 1) * width : 0;
    const max = sign < 0 ? 0 : sign * (tabs.length - 1) * width;
    pageX.set(reduced ? g.x0 : rubber(g.x0 + dx, Math.min(min, max), Math.max(min, max)));
  };
  const finish = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    drag.current = null;
    if (!g || g.id !== e.pointerId) return;
    if (g.kind === "bar") {
      const { min, max } = metrics();
      const travel = Math.abs(e.clientX - g.sx);
      if (travel > 36) {
        suppress.current = true;
        const view = bar.current;
        const mid = view ? view.getBoundingClientRect().left + view.clientWidth / 2 : 0;
        let nearest = index;
        let best = Infinity;
        tabRefs.current.forEach((tab, i) => {
          if (!tab) return;
          const rect = tab.getBoundingClientRect();
          const dist = Math.abs(rect.left + rect.width / 2 - mid);
          if (dist < best) {
            best = dist;
            nearest = i;
          }
        });
        go(nearest);
        return;
      }
      if (g.moved) suppress.current = true;
      const rest = Math.min(max, Math.max(min, stripX.get()));
      track(animate(stripX, reduced ? g.x0 : rest, spring));
      return;
    }
    if (!g.moved || !g.locked) {
      track(animate(pageX, ((metrics().rtl ? 1 : -1) * index * metrics().width), spring));
      return;
    }
    const { rtl, width } = metrics();
    const sign = rtl ? 1 : -1;
    const unit = sign * width || 1;
    const projected = pageX.get() + g.vx * 160;
    const nearest = Math.max(0, Math.min(tabs.length - 1, Math.round(projected / unit)));
    go(nearest);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = metrics().rtl;
    const keyDir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Home") {
      e.preventDefault();
      go(0);
      tabRefs.current[0]?.focus();
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      go(tabs.length - 1);
      tabRefs.current[tabs.length - 1]?.focus();
      return;
    }
    if (!keyDir) return;
    e.preventDefault();
    const next = index + (rtl ? -keyDir : keyDir);
    const i = Math.max(0, Math.min(tabs.length - 1, next));
    go(i);
    tabRefs.current[i]?.focus();
  };

  return (
    <div ref={root} className={cn("w-full max-w-sm overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <div
        ref={bar}
        role="tablist"
        aria-label="Sections"
        onKeyDown={onKeyDown}
        onPointerDown={onBarDown}
        onPointerMove={onMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        className="relative cursor-grab touch-none overflow-hidden border-b active:cursor-grabbing"
      >
        <motion.div ref={strip} style={{ x: stripX }} className="relative flex w-max">
          {tabs.map((tab, i) => {
            const selected = i === index;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                id={`swipe-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`swipe-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  if (suppress.current) {
                    suppress.current = false;
                    return;
                  }
                  go(i);
                }}
                className={cn(
                  "h-11 shrink-0 px-3.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  selected ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
          <motion.span
            aria-hidden
            className="absolute bottom-0 h-0.5 rounded-full bg-primary"
            initial={false}
            animate={{ x: mark.x + 8, width: Math.max(12, mark.w - 16) }}
            transition={spring}
          />
        </motion.div>
      </div>
      <p className="px-3.5 pt-2 text-[11px] text-muted-foreground">Drag the bar, or swipe the page.</p>
      <div
        ref={page}
        className="overflow-hidden touch-none [container-type:inline-size]"
        onPointerDown={onPageDown}
        onPointerMove={onMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        <motion.div style={{ x: pageX }} className="flex">
          {tabs.map((tab, i) => (
            <div
              key={tab.id}
              id={`swipe-panel-${tab.id}`}
              role="tabpanel"
              aria-labelledby={`swipe-tab-${tab.id}`}
              aria-hidden={i !== index}
              className="w-[100cqi] shrink-0 px-3.5 py-3"
            >
              <ul className="space-y-1.5">
                {tab.lines.map((line) => (
                  <li key={line} className="rounded-xl bg-muted/70 px-3 py-2 text-xs text-foreground">{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </motion.div>
      </div>
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
    </div>
  );
}
