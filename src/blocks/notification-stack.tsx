// Notification stack: iOS lock-screen notifications in Liquid Glass. They
// rest as a stack, the newest in front with the others peeking out beneath,
// smaller and fainter. Tap the stack and the cards spring apart into a list,
// one after another; Show less gathers them again. Swipe a card toward the
// start to clear it: it follows the finger, and on release the flick is
// projected (velocity × 0.2 s) to decide whether it flies off or springs
// back with your velocity. Swiping the other way rubber-bands. The rest of
// the stack reflows on springs. A new touch catches a card mid-flight.
// Mirrors in RTL. Every card has a real Clear button (shown on hover and
// focus) so nothing needs a swipe, and the stack toggle is a button with
// aria-expanded.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls } from "motion/react";
import { Calendar, CloudSun, Mail, MessageCircle, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type NotificationStackProps = {
  /** Spring stiffness for reflow, 200–600. */
  stiffness?: number;
  /** Delay between cards as the stack fans out, in ms. */
  stagger?: number;
  /** How far the cards behind peek out when stacked, in px. */
  peek?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  className?: string;
};

type Note = { id: string; app: string; icon: typeof Mail; tone: string; title: string; body: string; time: string };

const NOTES: Note[] = [
  { id: "n1", app: "Messages", icon: MessageCircle, tone: "bg-success", title: "Maya Patel", body: "Landing at 6:40, see you at arrivals!", time: "now" },
  { id: "n2", app: "Calendar", icon: Calendar, tone: "bg-destructive", title: "Design review", body: "In 15 minutes · Studio B", time: "2m ago" },
  { id: "n3", app: "Weather", icon: CloudSun, tone: "bg-primary", title: "Rain starting soon", body: "Light rain from about 4 PM, 70% chance", time: "18m ago" },
  { id: "n4", app: "Mail", icon: Mail, tone: "bg-chart-1", title: "Linear", body: "3 issues were assigned to you", time: "1h ago" },
];

const CARD_H = 52;
const GAP = 6;
const PROJECT_S = 0.2;

const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(16px) saturate(190%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves={2} seed={5} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

const GLASS = "[--rim:color-mix(in_oklab,var(--card)_90%,transparent)] dark:[--rim:color-mix(in_oklab,var(--foreground)_24%,transparent)] bg-[color-mix(in_oklab,var(--card)_55%,transparent)]";

function Card({
  note,
  index,
  expanded,
  count,
  stiffness,
  stagger,
  peek,
  sign,
  width,
  glassStyle,
  onClear,
  onExpand,
}: {
  note: Note;
  index: number;
  expanded: boolean;
  count: number;
  stiffness: number;
  stagger: number;
  peek: number;
  sign: number;
  width: number;
  glassStyle: React.CSSProperties;
  onClear: () => void;
  onExpand: () => void;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0); // logical: negative is toward the start
  const physicalX = useTransform(x, (v) => v * sign);
  const fade = useTransform(x, (v) => 1 - Math.min(1, Math.max(0, -v / width)) * 0.6);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => () => anim.current?.stop(), []);

  const spring = (velocity = 0) => (reduce ? { type: "spring" as const, stiffness: 500, damping: 55 } : { type: "spring" as const, stiffness, damping: 34, velocity });
  const fly = (velocity = 0) => {
    setLeaving(true);
    anim.current?.stop();
    anim.current = animate(x, -width * 1.25, { ...spring(Math.min(velocity, -800)), stiffness: 260, damping: 30, restDelta: 4 });
    anim.current.finished.then(onClear);
  };

  const drag = useRef<{ id: number; sx: number; sy: number; from: number; axis: "x" | "y" | null } | null>(null);
  const interactive = expanded || index === 0;
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || leaving || (e.pointerType === "mouse" && e.button !== 0)) return;
    anim.current?.stop();
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from: x.get(), axis: null };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = (e.clientX - d.sx) * sign;
    if (!d.axis) {
      if (Math.hypot(dx, e.clientY - d.sy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(e.clientY - d.sy) ? "x" : "y";
      if (d.axis === "x") e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.axis !== "x") return;
    const raw = d.from + dx;
    x.set(raw > 0 ? rubberBand(raw, width, 0.55) : raw);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.axis !== "x") {
      if (!d.axis && !expanded) onExpand();
      return;
    }
    const v = x.getVelocity();
    if (x.get() + v * PROJECT_S < -width * 0.45) fly(v);
    else {
      anim.current?.stop();
      anim.current = animate(x, 0, spring(v));
    }
  };

  // Stacked: cards behind sit lower, smaller and fainter. Expanded: a list.
  const behind = Math.min(index, 3);
  const target = expanded
    ? { y: index * (CARD_H + GAP), scale: 1, opacity: 1 }
    : { y: behind * peek, scale: 1 - behind * 0.05, opacity: index > 2 ? 0 : 1 - behind * 0.18 };
  const delay = reduce ? 0 : (expanded ? index : count - 1 - index) * (stagger / 1000);

  return (
    <motion.div
      className="absolute inset-x-0 top-0"
      style={{ zIndex: count - index }}
      initial={false}
      animate={target}
      transition={{ ...spring(), delay }}
    >
      <motion.div
        role="listitem"
        aria-label={`${note.app}: ${note.title}. ${note.body}`}
        style={{ x: physicalX, opacity: fade, height: CARD_H, ...glassStyle }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        whileTap={interactive ? { scale: 0.98 } : undefined}
        className={cn(GLASS, "group relative flex touch-pan-y select-none items-center gap-2.5 rounded-[1.25rem] px-3 shadow-raised")}
      >
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_var(--rim),inset_0_0_0_1px_color-mix(in_oklab,var(--rim)_40%,transparent)]" />
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[9px] text-background", note.tone)}>
          <note.icon className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[13px] font-semibold">{note.title}</span>
            <span className="shrink-0 text-[10px] text-muted-foreground">{note.time}</span>
          </span>
          <span className="block truncate text-xs">{note.body}</span>
        </span>
        <button
          type="button"
          aria-label={`Clear ${note.app} notification`}
          tabIndex={interactive ? 0 : -1}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => fly()}
          className="absolute -top-2 -start-2 flex size-6 items-center justify-center rounded-full bg-card text-muted-foreground opacity-0 shadow-card transition-opacity before:absolute before:-inset-2 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X className="size-3.5" />
        </button>
      </motion.div>
    </motion.div>
  );
}

export function NotificationStack({ stiffness = 380, stagger = 40, peek = 9, refraction = 16, className }: NotificationStackProps) {
  const [notes, setNotes] = useState(NOTES);
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(280);
  const [sign, setSign] = useState(1);
  const list = useRef<HTMLDivElement>(null);
  const glass = useGlass(refraction);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    setSign(getComputedStyle(el).direction === "rtl" ? -1 : 1);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (notes.length < 2) setExpanded(false);
  }, [notes.length]);

  const height = expanded ? notes.length * (CARD_H + GAP) : CARD_H + Math.min(2, notes.length - 1) * peek;

  return (
    <div className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_15%_20%,var(--chart-4),transparent_50%),radial-gradient(circle_at_90%_30%,var(--chart-2),transparent_45%),radial-gradient(circle_at_50%_100%,var(--chart-1),transparent_60%),var(--primary)] px-3 pt-3 shadow-raised", className)}>
      {glass.svg}
      <motion.div className="overflow-hidden text-center text-primary-foreground" initial={false} animate={{ opacity: expanded ? 0 : 1, scale: expanded ? 0.9 : 1, height: expanded ? 0 : "auto" }} transition={{ type: "spring", stiffness, damping: 36 }}>
        <p className="text-[11px] font-medium opacity-90">Tuesday, June 16</p>
        <p dir="ltr" className="text-5xl font-bold leading-none tracking-tight">9:41</p>
      </motion.div>

      <div className="mt-3 flex h-8 items-center justify-between px-1 text-primary-foreground">
        <p className="text-sm font-semibold">{notes.length ? "Notification Centre" : ""}</p>
        {notes.length > 1 && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="h-8 rounded-full bg-[color-mix(in_oklab,var(--card)_30%,transparent)] px-3 text-xs font-medium backdrop-blur-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {expanded ? "Show less" : `${notes.length} notifications`}
          </button>
        )}
      </div>

      <motion.div ref={list} role="list" aria-label="Notifications" className="relative mt-2" animate={{ height }} transition={{ type: "spring", stiffness, damping: 36 }}>
        {notes.map((n, i) => (
          <Card
            key={n.id}
            note={n}
            index={i}
            expanded={expanded}
            count={notes.length}
            stiffness={stiffness}
            stagger={stagger}
            peek={peek}
            sign={sign}
            width={width}
            glassStyle={glass.style}
            onClear={() => setNotes((all) => all.filter((x) => x.id !== n.id))}
            onExpand={() => notes.length > 1 && setExpanded(true)}
          />
        ))}
        {notes.length === 0 && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => setNotes(NOTES)}
            className="mx-auto mt-6 flex h-10 items-center rounded-full bg-[color-mix(in_oklab,var(--card)_30%,transparent)] px-4 text-xs font-medium text-primary-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            No older notifications · Replay
          </motion.button>
        )}
      </motion.div>
    </div>
  );
}
