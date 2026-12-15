// Large title: an iOS navigation bar whose big bold title collapses into the
// small centred title as the list scrolls. The list scrolls on its own
// physics: wheel, drag and flick, with momentum that coasts and bounces off
// the ends. Pull down past the top and it rubber-bands with iOS's resistance
// curve while the large title swells from its leading corner; let go and it
// springs back with your release velocity. As the large title slides under
// the bar, the bar's Liquid Glass fades in with a hairline and the small
// title rises into place. The list is a focusable region: arrows, Page
// Up/Down, Space, Home and End scroll it. Mirrors in RTL (the title grows from
// the inline start).

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls } from "motion/react";
import { ChevronLeft, Search, SquarePen } from "lucide-react";

import { cn } from "@/lib/cn";

export type LargeTitleProps = {
  title?: string;
  backLabel?: string;
  items?: { title: string; date: string; snippet: string }[];
  /** Rubber-band resistance, 0.2 (stiff) to 1 (loose). */
  rubber?: number;
  /** How much the large title swells when pulled down, 0 to 0.3. */
  stretch?: number;
  /** How long a flick coasts, 150 (short) to 700 ms (long). */
  glide?: number;
  className?: string;
};

const NOTES = [
  { title: "Trip to Lisbon", date: "9:41 AM", snippet: "Pastéis de Belém before 10, tram 28 after lunch" },
  { title: "Groceries", date: "Yesterday", snippet: "Oat milk, lemons, sourdough, basil, parmesan" },
  { title: "Q3 planning", date: "Yesterday", snippet: "Ship detents first, then the share sheet" },
  { title: "Book list", date: "Tuesday", snippet: "Piranesi, The Overstory, Sea of Tranquility" },
  { title: "Running log", date: "Monday", snippet: "5.2 km in 27:10, felt easy, negative split" },
  { title: "Gift ideas", date: "Sunday", snippet: "Film camera for Sam, pottery class for Mom" },
  { title: "Apartment", date: "Jun 12", snippet: "Ask about the parking spot and the lease date" },
  { title: "Recipes to try", date: "Jun 9", snippet: "Miso butter pasta, charred broccoli salad" },
  { title: "Podcast notes", date: "Jun 3", snippet: "Constraints make better products. Ship small." },
  { title: "Garden", date: "May 28", snippet: "Tomatoes need staking, basil going strong" },
];

const BAR_H = 44;
const TITLE_H = 44;

const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

export function LargeTitle({ title = "Notes", backLabel = "Folders", items = NOTES, rubber = 0.55, stretch = 0.12, glide = 325, className }: LargeTitleProps) {
  const reduce = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [maxScroll, setMaxScroll] = useState(0);
  const [viewH, setViewH] = useState(288);
  const raw = useMotionValue(0); // the unconstrained scroll position from input
  const scroll = useMotionValue(0); // what is shown, rubber-banded
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const wheelIdle = useRef<number | undefined>(undefined);
  const live = useRef({ maxScroll, viewH, rubber });
  live.current = { maxScroll, viewH, rubber };

  // Map the raw position onto the shown one, rubber-banding past either end.
  const show = (v: number) => {
    const { maxScroll: max, viewH: h, rubber: c } = live.current;
    scroll.set(v < 0 ? rubberBand(v, h, c) : v > max ? max + rubberBand(v - max, h, c) : v);
  };

  useLayoutEffect(() => {
    const v = viewport.current;
    const c = content.current;
    if (!v || !c) return;
    const measure = () => {
      setViewH(v.clientHeight);
      setMaxScroll(Math.max(0, c.scrollHeight - v.clientHeight));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    ro.observe(c);
    measure();
    return () => ro.disconnect();
  }, []);

  const springBack = (velocity = 0) => {
    const { maxScroll: max } = live.current;
    const cur = scroll.get();
    const target = cur < 0 ? 0 : cur > max ? max : null;
    if (target === null) return;
    anim.current?.stop();
    raw.set(cur);
    anim.current = animate(scroll, target, reduce ? { type: "spring", stiffness: 400, damping: 50 } : { type: "spring", stiffness: 320, damping: 34, velocity });
    anim.current.finished.then(() => raw.set(scroll.get()));
  };

  // Convert the shown position back into raw input (inverse rubber-band), so catching a moving list never jumps.
  const syncRaw = () => {
    const s = scroll.get();
    const { maxScroll: max, viewH: h, rubber: c } = live.current;
    const unband = (o: number) => (Math.sign(o) * (1 / (1 - Math.min(0.95, Math.abs(o) / h)) - 1) * h) / c;
    raw.set(s < 0 ? unband(s) : s > max ? max + unband(s - max) : s);
  };

  // Wheel: scroll with resistance past the ends, then spring back once the wheel goes quiet.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      anim.current?.stop();
      syncRaw();
      const { maxScroll: max } = live.current;
      const at = raw.get();
      // Past an end, each wheel tick moves less, like dragging against the band.
      const outside = at < 0 || at > max;
      raw.set(at + e.deltaY * (outside ? 0.35 : 1));
      show(raw.get());
      window.clearTimeout(wheelIdle.current);
      wheelIdle.current = window.setTimeout(() => springBack(), 90);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(wheelIdle.current);
      anim.current?.stop();
    };
    // show/springBack read live values through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drag = useRef<{ id: number; y: number; from: number; moved: boolean } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop(); // catch a coasting list
    syncRaw();
    drag.current = { id: e.pointerId, y: e.clientY, from: raw.get(), moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    raw.set(d.from - dy);
    show(raw.get());
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    const v = scroll.getVelocity();
    const { maxScroll: max } = live.current;
    const cur = scroll.get();
    if (cur < 0 || cur > max || reduce || Math.abs(v) < 50) return springBack(v);
    // Momentum: coast with exponential decay, bouncing off the ends on a spring.
    anim.current?.stop();
    anim.current = animate(scroll, cur, {
      type: "inertia",
      velocity: v,
      power: 0.8,
      timeConstant: glide,
      min: 0,
      max,
      bounceStiffness: 260,
      bounceDamping: 30,
      restDelta: 0.5,
    });
    anim.current.finished.then(() => raw.set(scroll.get()));
  };

  const scrollTo = (target: number) => {
    const t = Math.max(0, Math.min(live.current.maxScroll, target));
    anim.current?.stop();
    anim.current = animate(scroll, t, reduce ? { type: "spring", stiffness: 400, damping: 50 } : { type: "spring", stiffness: 260, damping: 34 });
    raw.set(t);
  };

  const contentY = useTransform(scroll, (v) => -v);
  const titleScale = useTransform(scroll, (v) => (v < 0 ? 1 + Math.min(stretch, (-v / 220) * stretch * 2.4) : 1));
  const largeOpacity = useTransform(scroll, [TITLE_H * 0.4, TITLE_H], [1, 0]);
  const smallOpacity = useTransform(scroll, [TITLE_H * 0.7, TITLE_H + 6], [0, 1]);
  const smallY = useTransform(scroll, [TITLE_H * 0.7, TITLE_H + 6], [6, 0]);
  const barGlass = useTransform(scroll, [TITLE_H - 4, TITLE_H + 14], [0, 1]);
  const searchOpacity = useTransform(scroll, [TITLE_H + 4, TITLE_H + 26], [1, 0]);

  return (
    <div className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] bg-background shadow-raised", className)}>
      {/* Nav bar: glass that fades in once the large title has gone under it. */}
      <div className="absolute inset-x-0 top-0 z-10" style={{ height: BAR_H }}>
        <motion.div
          aria-hidden
          className="absolute inset-0 border-b border-[color-mix(in_oklab,var(--foreground)_10%,transparent)] bg-[color-mix(in_oklab,var(--background)_70%,transparent)] [backdrop-filter:blur(18px)_saturate(190%)]"
          style={{ opacity: barGlass }}
        />
        <div className="relative flex h-full items-center justify-between px-1.5">
          <button type="button" className="flex h-10 items-center gap-0.5 rounded-full pe-2 text-sm text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <ChevronLeft className="size-5 rtl:-scale-x-100" /> {backLabel}
          </button>
          <motion.span aria-hidden className="pointer-events-none absolute inset-x-0 text-center text-sm font-semibold" style={{ opacity: smallOpacity, y: smallY }}>
            {title}
          </motion.span>
          <button type="button" aria-label="New note" className="flex size-10 items-center justify-center rounded-full text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <SquarePen className="size-[18px]" />
          </button>
        </div>
      </div>

      <div
        ref={viewport}
        role="region"
        aria-label={title}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none select-none overflow-hidden focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return; // the search field keeps its own keys
          const page = viewH - BAR_H - 24;
          const step: Record<string, number> = { ArrowDown: 48, ArrowUp: -48, PageDown: page, PageUp: -page, " ": e.shiftKey ? -page : page };
          if (e.key in step) scrollTo(scroll.get() + step[e.key]);
          else if (e.key === "Home") scrollTo(0);
          else if (e.key === "End") scrollTo(maxScroll);
          else return;
          e.preventDefault();
        }}
      >
        <motion.div ref={content} style={{ y: contentY }} className="px-4 pb-6">
          <div style={{ height: BAR_H }} />
          <motion.h2 className="origin-left text-[30px] font-bold leading-[44px] tracking-tight rtl:origin-right" style={{ scale: titleScale, opacity: largeOpacity }}>
            {title}
          </motion.h2>
          <motion.label style={{ opacity: searchOpacity }} className="mb-3 mt-1 flex h-9 items-center gap-2 rounded-xl bg-muted px-3 text-sm text-muted-foreground">
            <Search className="size-4" />
            <input placeholder="Search" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" onPointerDown={(e) => e.stopPropagation()} />
          </motion.label>
          <ul className="overflow-hidden rounded-2xl bg-card shadow-card">
            {items.map((n) => (
              <li key={n.title} className="border-b border-[color-mix(in_oklab,var(--border)_80%,transparent)] px-3.5 py-2.5 last:border-b-0">
                <p className="truncate text-sm font-semibold">{n.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="text-foreground/80">{n.date}</span> {n.snippet}
                </p>
              </li>
            ))}
          </ul>
          <p className="pt-3 text-center text-[11px] text-muted-foreground">{items.length} Notes</p>
        </motion.div>
      </div>
    </div>
  );
}
