// Rubber list: a scroll container with iOS physics on every device. Wheel,
// drag or flick it: flicks coast with momentum and bounce off the ends, and
// pulling past an end rubber-bands with iOS's resistance curve before
// springing back with your release velocity. A new touch catches a moving
// list. The rows are springy, like Messages bubbles: the row you grab follows
// the finger exactly and rows further away trail on softer springs, so the
// list gently stretches and bunches as it moves. The thin scroll indicator
// appears while scrolling and squashes when overscrolled. The list is a
// focusable region (arrows, Page Up/Down, Space, Home, End). Reduced motion
// keeps the rows rigid and drops the coasting.

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type RubberListProps = {
  /** Rows to scroll. Defaults to a short conversation. */
  items?: ReactNode[];
  label?: string;
  /** Rubber-band resistance, 0.2 (stiff) to 1 (loose). */
  rubber?: number;
  /** How long a flick coasts, 150 (short) to 700 ms (long). */
  glide?: number;
  /** How much far rows trail behind, 0 (rigid) to 100. */
  springiness?: number;
  className?: string;
};

const CHAT: { me: boolean; text: string }[] = [
  { me: false, text: "Did you see the new sheet detents?" },
  { me: true, text: "Yes! The flick projection feels so right" },
  { me: false, text: "It catches the sheet mid-flight too" },
  { me: true, text: "That's the bit I always miss on the web" },
  { me: false, text: "Try pulling the list past the top" },
  { me: true, text: "Oh that rubber band is perfect" },
  { me: false, text: "Same curve iOS uses, 0.55 resistance" },
  { me: true, text: "And the bubbles trail a little behind" },
  { me: false, text: "Springs all the way down" },
  { me: true, text: "Shipping it Friday?" },
  { me: false, text: "Friday. Coffee first" },
  { me: true, text: "Deal" },
];

const ROW_GAP = 6;

const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

/** One row: follows the scroll through its own spring, softer the further it is from the grabbed row. */
function Row({ scroll, stiffness, children }: { scroll: MotionValue<number>; stiffness: number | null; children: ReactNode }) {
  const springy = useSpring(scroll, { stiffness: stiffness ?? 1000, damping: stiffness ? 2 * Math.sqrt(stiffness) * 0.85 : 60, mass: 1 });
  const y = useTransform(stiffness ? springy : scroll, (v) => -v);
  return <motion.li style={{ y }}>{children}</motion.li>;
}

export function RubberList({ items, label = "Conversation", rubber = 0.55, glide = 325, springiness = 55, className }: RubberListProps) {
  const reduce = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLUListElement>(null);
  const [maxScroll, setMaxScroll] = useState(0);
  const [viewH, setViewH] = useState(288);
  const [contentH, setContentH] = useState(600);
  const [anchor, setAnchor] = useState(0);
  const [active, setActive] = useState(false);
  const raw = useMotionValue(0);
  const scroll = useMotionValue(0);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const timers = useRef<{ wheel?: number; idle?: number }>({});
  const live = useRef({ maxScroll, viewH, rubber });
  live.current = { maxScroll, viewH, rubber };

  const rows: ReactNode[] =
    items ??
    CHAT.map((m, i) => (
      <p key={i} className={cn("max-w-[78%] rounded-2xl px-3 py-1.5 text-[13px] leading-snug", m.me ? "ms-auto rounded-ee-md bg-primary text-primary-foreground" : "me-auto rounded-es-md bg-muted")}>
        {m.text}
      </p>
    ));

  useLayoutEffect(() => {
    const v = viewport.current;
    const c = content.current;
    if (!v || !c) return;
    const measure = () => {
      setViewH(v.clientHeight);
      setContentH(c.scrollHeight);
      setMaxScroll(Math.max(0, c.scrollHeight - v.clientHeight));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    ro.observe(c);
    measure();
    return () => ro.disconnect();
  }, []);

  // Show the indicator while moving; fade it a moment after things go still.
  useMotionValueEvent(scroll, "change", () => {
    setActive(true);
    window.clearTimeout(timers.current.idle);
    timers.current.idle = window.setTimeout(() => setActive(false), 700);
  });

  const show = (v: number) => {
    const { maxScroll: max, viewH: h, rubber: c } = live.current;
    scroll.set(v < 0 ? rubberBand(v, h, c) : v > max ? max + rubberBand(v - max, h, c) : v);
  };
  // Inverse rubber-band: turn the shown position back into raw input so catching a moving list never jumps.
  const syncRaw = () => {
    const s = scroll.get();
    const { maxScroll: max, viewH: h, rubber: c } = live.current;
    const unband = (o: number) => (Math.sign(o) * (1 / (1 - Math.min(0.95, Math.abs(o) / h)) - 1) * h) / c;
    raw.set(s < 0 ? unband(s) : s > max ? max + unband(s - max) : s);
  };
  const springBack = (velocity = 0) => {
    const max = live.current.maxScroll;
    const cur = scroll.get();
    const target = cur < 0 ? 0 : cur > max ? max : null;
    if (target === null) return;
    anim.current?.stop();
    anim.current = animate(scroll, target, reduce ? { type: "spring", stiffness: 400, damping: 50 } : { type: "spring", stiffness: 300, damping: 32, velocity });
  };

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      anim.current?.stop();
      syncRaw();
      const max = live.current.maxScroll;
      const at = raw.get();
      raw.set(at + e.deltaY * (at < 0 || at > max ? 0.35 : 1));
      show(raw.get());
      window.clearTimeout(timers.current.wheel);
      timers.current.wheel = window.setTimeout(() => springBack(), 90);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    const t = timers.current;
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(t.wheel);
      window.clearTimeout(t.idle);
      anim.current?.stop();
    };
    // show/syncRaw/springBack read live values through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drag = useRef<{ id: number; y: number; from: number; moved: boolean } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop();
    syncRaw();
    // The grabbed row is stiffest; the rest trail by distance from it.
    const li = (e.target as HTMLElement).closest("li");
    const all = [...(content.current?.children ?? [])];
    setAnchor(li ? Math.max(0, all.indexOf(li)) : 0);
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
    if (!d || d.id !== e.pointerId || !d.moved) return;
    const v = scroll.getVelocity();
    const max = live.current.maxScroll;
    const cur = scroll.get();
    if (cur < 0 || cur > max || reduce || Math.abs(v) < 50) return springBack(v);
    anim.current?.stop();
    anim.current = animate(scroll, cur, { type: "inertia", velocity: v, power: 0.8, timeConstant: glide, min: 0, max, bounceStiffness: 260, bounceDamping: 28, restDelta: 0.5 });
  };

  const scrollTo = (target: number) => {
    const t = Math.max(0, Math.min(maxScroll, target));
    anim.current?.stop();
    anim.current = animate(scroll, t, reduce ? { type: "spring", stiffness: 400, damping: 50 } : { type: "spring", stiffness: 240, damping: 32 });
  };

  // The indicator: proportional thumb that squashes when overscrolled.
  const thumbH = Math.max(28, (viewH * viewH) / Math.max(viewH, contentH));
  const track = viewH - 12;
  const thumbHeight = useTransform(scroll, (v) => {
    const over = v < 0 ? -v : v > maxScroll ? v - maxScroll : 0;
    return Math.max(8, thumbH - over * 0.9);
  });
  const thumbY = useTransform(scroll, (v) => {
    if (v <= 0) return 0;
    if (v >= maxScroll) return track - Math.max(8, thumbH - (v - maxScroll) * 0.9);
    return (v / Math.max(1, maxScroll)) * (track - thumbH);
  });

  const rigid = reduce || springiness === 0;
  return (
    <div className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] border bg-card shadow-raised", className)}>
      <div
        ref={viewport}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none select-none overflow-hidden focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const page = viewH - 40;
          const step: Record<string, number> = { ArrowDown: 44, ArrowUp: -44, PageDown: page, PageUp: -page, " ": e.shiftKey ? -page : page };
          if (e.key in step) scrollTo(scroll.get() + step[e.key]);
          else if (e.key === "Home") scrollTo(0);
          else if (e.key === "End") scrollTo(maxScroll);
          else return;
          e.preventDefault();
        }}
      >
        <ul ref={content} className="flex flex-col px-3 py-4" style={{ gap: ROW_GAP }}>
          {rows.map((node, i) => (
            <Row key={i} scroll={scroll} stiffness={rigid ? null : Math.max(140, 1000 - Math.abs(i - anchor) * springiness * 2.2)}>
              {node}
            </Row>
          ))}
        </ul>
      </div>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute end-1 top-1.5 w-[3px] rounded-full bg-[color-mix(in_oklab,var(--foreground)_35%,transparent)] transition-opacity duration-300"
        style={{ height: thumbHeight, y: thumbY, opacity: active && maxScroll > 0 ? 1 : 0 }}
      />
    </div>
  );
}
