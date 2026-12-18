// Swipe tab bar: a tab strip wider than its frame, in three styles that all
// drag the same way. Underline, a sliding pill, or an icon dock. Drag the bar
// and the page slides with it. Swipe the page and the bar keeps up. A flick
// keeps its speed into the spring, then the tab nearest that landing is
// selected. Rubber-banding past either end. A short press still selects.
// Arrow keys, Home and End move one tab, mirrored in RTL. Reduced motion snaps.

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { Boxes, CalendarDays, ClipboardList, Receipt, Truck, Users, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type SwipeTabLook = "underline" | "pill" | "icons";

export type SwipeTab = { id: string; label: string; lines: string[]; icon?: LucideIcon };

export type SwipeTabBarProps = {
  tabs?: SwipeTab[];
  /** Underline, a sliding capsule, or an icon dock. All three drag the same way. */
  look?: SwipeTabLook;
  /** Spring liveliness, 0 (crisp) to 100. */
  bounce?: number;
  className?: string;
};

const TABS: SwipeTab[] = [
  { id: "today", label: "Today", icon: CalendarDays, lines: ["Harbor delivery · 11:30", "Cycle count, aisle 4", "Call Westbrook before noon"] },
  { id: "orders", label: "Orders", icon: ClipboardList, lines: ["#4821 Westbrook Builders", "#4820 Harbor Lofts", "#4819 Linden Street"] },
  { id: "stock", label: "Stock", icon: Boxes, lines: ["12.5 mm board · low", "60 mm stud · ok", "Joint compound · 8 pails"] },
  { id: "invoices", label: "Invoices", icon: Receipt, lines: ["INV-2048 open", "INV-2046 paid", "INV-2033 overdue"] },
  { id: "dispatch", label: "Dispatch", icon: Truck, lines: ["Truck 221 at dock 2", "Gate code 4418", "Pickup window 14:00"] },
  { id: "people", label: "People", icon: Users, lines: ["Maya · on the dock", "Jonas · quoting", "Priya · site visit"] },
];

type Flight = { stop: () => void };

type Geom = {
  rtl: boolean;
  pageWidth: number;
  min: number;
  max: number;
  /** Unclamped strip position that would center each tab. */
  ideals: number[];
  /** Strip pixels per tab. Negative in LTR. */
  gap: number;
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function SwipeTabBar({ tabs = TABS, look = "underline", bounce = 32, className }: SwipeTabBarProps) {
  const uid = useId();
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const flights = useRef<Flight[]>([]);
  const stripX = useMotionValue(0);
  const pageX = useMotionValue(0);
  const markX = useMotionValue(0);
  const markW = useMotionValue(0);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState("");
  const suppress = useRef(false);
  const drag = useRef<
    | {
        kind: "bar" | "page";
        id: number;
        sx: number;
        sy: number;
        strip0: number;
        page0: number;
        index0: number;
        gap: number;
        pageUnit: number;
        min: number;
        max: number;
        moved: boolean;
        lastX: number;
        lastT: number;
        vx: number;
        locked: boolean | null;
      }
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

  const rubber = (value: number, min: number, max: number) => {
    if (value < min) return min - (min - value) * 0.28;
    if (value > max) return max + (value - max) * 0.28;
    return value;
  };

  const measure = (): Geom => {
    const view = bar.current;
    const row = strip.current;
    const rtl = view ? getComputedStyle(view).direction === "rtl" : false;
    const pageWidth = page.current?.clientWidth || view?.clientWidth || 1;
    const overflow = view && row ? Math.max(0, row.scrollWidth - view.clientWidth) : 0;
    const min = rtl ? 0 : -overflow;
    const max = rtl ? overflow : 0;
    const viewRect = view?.getBoundingClientRect();
    const viewCenter = viewRect ? viewRect.left + viewRect.width / 2 : 0;
    const ideals = tabRefs.current.map((tab) => {
      if (!tab || !viewRect) return 0;
      const rect = tab.getBoundingClientRect();
      return stripX.get() + (viewCenter - (rect.left + rect.width / 2));
    });
    const gap = ideals.length > 1 ? (ideals[ideals.length - 1]! - ideals[0]!) / (ideals.length - 1) : 0;
    return { rtl, pageWidth, min, max, ideals, gap };
  };

  const restFor = (g: Geom, i: number) => clamp(g.ideals[i] ?? 0, g.min, g.max);
  const pageUnitOf = (g: Geom) => (g.rtl ? 1 : -1) * g.pageWidth;

  const placeMark = (i: number, immediate: boolean) => {
    const tab = tabRefs.current[i];
    if (!tab) return;
    const inset = look === "underline" ? 8 : 4;
    const x = tab.offsetLeft + inset;
    const w = Math.max(12, tab.offsetWidth - inset * 2);
    if (immediate || reduced) {
      markX.set(x);
      markW.set(w);
      return;
    }
    track(animate(markX, x, spring));
    track(animate(markW, w, spring));
  };

  const go = (next: number, velocity?: { strip: number; page: number }, immediate = false) => {
    const i = clamp(next, 0, tabs.length - 1);
    const g = measure();
    const pageTarget = i * pageUnitOf(g);
    const stripTarget = restFor(g, i);
    indexRef.current = i;
    setIndex(i);
    setStatus(tabs[i] ? `${tabs[i].label} selected` : "");
    stop();
    placeMark(i, immediate || !!reduced);
    if (reduced || immediate) {
      pageX.set(pageTarget);
      stripX.set(stripTarget);
      return;
    }
    track(animate(pageX, pageTarget, { ...spring, velocity: velocity?.page ?? 0 }));
    track(animate(stripX, stripTarget, { ...spring, velocity: velocity?.strip ?? 0 }));
  };

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const settle = () => {
      const g = measure();
      const i = indexRef.current;
      stripX.set(restFor(g, i));
      pageX.set(i * pageUnitOf(g));
      placeMark(i, true);
    };
    settle();
    const ro = new ResizeObserver(settle);
    ro.observe(el);
    return () => ro.disconnect();
    // Settle when the stage size changes. Gestures after that go through go().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look, tabs]);

  const begin = (kind: "bar" | "page", e: ReactPointerEvent<HTMLElement>) => {
    stop();
    const g = measure();
    const last = Math.max(0, tabs.length - 1);
    const unit = pageUnitOf(g);
    drag.current = {
      kind,
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      strip0: stripX.get(),
      page0: pageX.get(),
      index0: indexRef.current,
      gap: g.gap || -1,
      pageUnit: unit || -1,
      min: kind === "bar" ? g.min : Math.min(0, last * unit),
      max: kind === "bar" ? g.max : Math.max(0, last * unit),
      moved: false,
      lastX: e.clientX,
      lastT: e.timeStamp,
      vx: 0,
      locked: null,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onBarDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    begin("bar", e);
  };
  const onPageDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea")) return;
    begin("page", e);
  };
  const follow = (g: NonNullable<typeof drag.current>, value: number) => {
    const f = g.index0 + (value - (g.kind === "bar" ? g.strip0 : g.page0)) / (g.kind === "bar" ? g.gap : g.pageUnit);
    if (g.kind === "bar") {
      stripX.set(value);
      pageX.set(g.page0 + (f - g.index0) * g.pageUnit);
    } else {
      pageX.set(value);
      stripX.set(g.strip0 + (f - g.index0) * g.gap);
    }
    const shown = clamp(Math.round(f), 0, tabs.length - 1);
    if (Math.abs(f - g.index0) > 0.45 && shown !== indexRef.current) {
      indexRef.current = shown;
      setIndex(shown);
      placeMark(shown, false);
    }
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const dt = Math.max(1, e.timeStamp - g.lastT);
    g.vx = (e.clientX - g.lastX) / dt;
    g.lastX = e.clientX;
    g.lastT = e.timeStamp;
    const dx = e.clientX - g.sx;
    if (g.kind === "page") {
      const dy = e.clientY - g.sy;
      if (g.locked === null && Math.hypot(dx, dy) > 8) g.locked = Math.abs(dx) > Math.abs(dy);
      if (!g.locked) return;
    } else if (g.locked === null && Math.abs(dx) > 6) {
      g.locked = true;
    }
    if (!g.locked) return;
    const travel = e.clientX - g.sx;
    if (Math.abs(travel) > 8) g.moved = true;
    const next = (g.kind === "bar" ? g.strip0 : g.page0) + travel;
    follow(g, reduced ? (g.kind === "bar" ? g.strip0 : g.page0) : rubber(next, g.min, g.max));
  };
  const finish = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    drag.current = null;
    if (!g || g.id !== e.pointerId) return;
    const travel = Math.abs(e.clientX - g.sx);
    const base = g.kind === "bar" ? stripX.get() : pageX.get();
    const origin = g.kind === "bar" ? g.strip0 : g.page0;
    const step = g.kind === "bar" ? g.gap : g.pageUnit;
    const projected = g.index0 + (base + g.vx * 160 - origin) / (step || 1);
    const flick = Math.abs(g.vx) > 0.45;
    if (g.kind === "page" && (!g.moved || !g.locked)) {
      go(g.index0);
      return;
    }
    if (g.kind === "bar" && !g.moved && !flick) {
      if (g.locked) go(g.index0);
      return;
    }
    suppress.current = true;
    const nearest = travel > 28 || flick ? clamp(Math.round(projected), 0, tabs.length - 1) : g.index0;
    const pageV = g.kind === "page" ? g.vx * 1000 : g.vx * 1000 * (g.pageUnit / (g.gap || 1));
    const stripV = g.kind === "bar" ? g.vx * 1000 : g.vx * 1000 * (g.gap / (g.pageUnit || 1));
    go(nearest, { strip: stripV, page: pageV });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = measure().rtl;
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
    const i = clamp(next, 0, tabs.length - 1);
    go(i);
    tabRefs.current[i]?.focus();
  };

  const barView = (
    <div
      ref={bar}
      role="tablist"
      aria-label="Sections"
      onKeyDown={onKeyDown}
      onPointerDown={onBarDown}
      onPointerMove={onMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      className={cn(
        "relative cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing",
        look === "underline" && "border-b",
        look === "pill" && "mx-3 my-2 rounded-full bg-muted p-1",
        look === "icons" && "border-t",
      )}
    >
      <motion.div ref={strip} style={{ x: stripX }} className="relative flex w-max">
        <motion.span
          aria-hidden
          className={cn(
            "pointer-events-none absolute",
            look === "underline" && "bottom-0 h-0.5 rounded-full bg-primary",
            look === "pill" && "top-0.5 bottom-0.5 rounded-full bg-card shadow-card ring-1 ring-foreground/15",
            look === "icons" && "inset-y-1 rounded-2xl bg-accent",
          )}
          style={{ x: markX, width: markW }}
        />
        {tabs.map((tab, i) => {
          const selected = i === index;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[i] = el; }}
              id={`${uid}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${uid}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => {
                if (suppress.current) {
                  suppress.current = false;
                  return;
                }
                go(i);
              }}
              className={cn(
                "relative z-10 shrink-0 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                look === "icons"
                  ? "flex h-14 w-[4.75rem] flex-col items-center justify-center gap-0.5 text-[10px]"
                  : "h-11 px-3.5 text-sm",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {look === "icons" && Icon ? <Icon className="size-4" /> : null}
              {tab.label}
            </button>
          );
        })}
      </motion.div>
    </div>
  );

  const pages = (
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
            id={`${uid}-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`${uid}-tab-${tab.id}`}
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
  );

  return (
    <div ref={root} className={cn("w-full max-w-sm overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      {look === "icons" ? pages : barView}
      <p className="px-3.5 py-2 text-[11px] text-muted-foreground">Drag the bar left or right, or swipe the page.</p>
      {look === "icons" ? barView : pages}
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
    </div>
  );
}
