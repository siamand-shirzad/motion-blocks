// Bottom sheet: an iOS-style resizable sheet with detents, made of Liquid
// Glass. Drag the grabber or header up and down; on release the sheet
// projects where your flick was heading (velocity × 0.2 s) and springs to the
// nearest detent, carrying the finger's velocity into the spring. Dragging
// past the top detent rubber-bands with iOS's resistance curve, and a flick
// down past the lowest detent dismisses it. A new touch catches the sheet
// mid-flight. As it rises to the large detent the backdrop dims and recedes.
// It is a role="dialog" with a label; the grabber is a button (Enter or Space
// cycles detents, arrows move between them) and Escape closes the sheet and
// returns focus to the button that opened it. The glass picks up an SVG
// refraction lens on Chromium and falls back to blur + saturate elsewhere.

import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls } from "motion/react";
import { Clock, House, MapPin, Search, Star } from "lucide-react";

import { cn } from "@/lib/cn";

export type BottomSheetProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Resting heights as fractions of the stage, low to high. */
  detents?: number[];
  title?: string;
  /** Sheet body. Defaults to a Maps-style search sheet. */
  children?: ReactNode;
  /** What sits behind the sheet (it dims and recedes as the sheet rises). */
  backdrop?: ReactNode;
  /** Spring stiffness for settling, 200–600. */
  stiffness?: number;
  /** How much the settle overshoots, 0 (none) to 100. */
  bounce?: number;
  /** Rubber-band resistance past the ends, 0.2 (stiff) to 1 (loose). */
  rubber?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const PROJECT_S = 0.2;
const DISMISS_VELOCITY = 900;

/** iOS rubber-band: the further past the limit, the harder it resists. */
const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(18px) saturate(190%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves={2} seed={4} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

/** The specular rim: a bright top edge and a hairline that catch the light. */
function GlassRim() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rim)_55%,transparent),transparent_38%)] shadow-[inset_0_1px_0_var(--rim),inset_0_0_0_1px_color-mix(in_oklab,var(--rim)_45%,transparent)]"
    />
  );
}

const GLASS = "[--rim:color-mix(in_oklab,var(--card)_90%,transparent)] dark:[--rim:color-mix(in_oklab,var(--foreground)_24%,transparent)] bg-[color-mix(in_oklab,var(--card)_52%,transparent)] shadow-raised";

function DefaultBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,var(--chart-2),transparent_45%),radial-gradient(circle_at_80%_10%,var(--chart-4),transparent_40%),radial-gradient(circle_at_60%_70%,var(--chart-1),transparent_50%),var(--muted)]">
      <svg className="absolute inset-0 size-full opacity-50" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d="M-5 70 C 25 55, 40 80, 70 60 S 100 40, 110 45" fill="none" stroke="var(--card)" strokeWidth="2.5" />
        <path d="M30 -5 C 35 30, 20 50, 45 105" fill="none" stroke="var(--card)" strokeWidth="1.6" />
      </svg>
      <MapPin className="absolute start-[56%] top-[38%] size-6 fill-destructive text-card drop-shadow" />
    </div>
  );
}

function DefaultBody() {
  const places = [
    { icon: House, name: "Home", note: "18 min · Light traffic" },
    { icon: Star, name: "Blue Bottle Coffee", note: "Open until 6 PM" },
    { icon: Clock, name: "Ferry Building", note: "Visited yesterday" },
    { icon: Clock, name: "Golden Gate Park", note: "Visited Sunday" },
  ];
  return (
    <div className="space-y-3 px-4 pb-6">
      <label className="flex h-10 items-center gap-2 rounded-xl bg-[color-mix(in_oklab,var(--muted)_70%,transparent)] px-3 text-sm text-muted-foreground">
        <Search className="size-4 shrink-0" />
        <input placeholder="Search Maps" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" />
      </label>
      <p className="pt-1 text-xs font-semibold text-muted-foreground">Recents</p>
      <ul className="divide-y divide-[color-mix(in_oklab,var(--border)_70%,transparent)]">
        {places.map(({ icon: Icon, name, note }) => (
          <li key={name} className="flex items-center gap-3 py-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{note}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BottomSheet({
  open: controlled,
  defaultOpen = true,
  onOpenChange,
  detents = [0.3, 0.92],
  title = "Search",
  children,
  backdrop,
  stiffness = 380,
  bounce = 25,
  rubber = 0.55,
  refraction = 22,
  className,
}: BottomSheetProps) {
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = controlled ?? innerOpen;
  const setOpen = (next: boolean) => {
    setInnerOpen(next);
    onOpenChange?.(next);
  };

  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const stage = useRef<HTMLDivElement>(null);
  const grabber = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [height, setHeight] = useState(320);
  const [detent, setDetent] = useState(0);
  const sorted = [...detents].sort((a, b) => a - b);
  const top = sorted[sorted.length - 1];

  // y is the sheet's top edge, measured down from the stage's top.
  const y = useMotionValue(defaultOpen ? height * (1 - sorted[0]) : height);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const restY = (i: number) => height * (1 - sorted[i]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    setHeight(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  const spring = (velocity = 0) =>
    reduce
      ? { type: "spring" as const, stiffness: 400, damping: 48, velocity: 0 }
      : { type: "spring" as const, stiffness, damping: Math.max(14, 40 - bounce * 0.24), velocity };

  const settle = (to: number, velocity = 0) => {
    anim.current?.stop();
    anim.current = animate(y, to, spring(velocity));
  };

  // Follow open state and detent on a spring; a resize alone just re-pins the sheet.
  const prev = useRef<{ open: boolean; detent: number } | null>(null);
  const flung = useRef<number | null>(null);
  useEffect(() => {
    const target = open ? restY(Math.min(detent, sorted.length - 1)) : height;
    const p = prev.current;
    prev.current = { open, detent };
    if (!p || (p.open === open && p.detent === detent)) {
      anim.current?.stop();
      y.jump(target);
      return;
    }
    // A release already launched this spring with the finger's velocity; don't restart it.
    if (flung.current !== null && Math.abs(flung.current - target) < 0.5) flung.current = null;
    else settle(target);
    if (open && !p.open) requestAnimationFrame(() => grabber.current?.focus({ preventScroll: true }));
    // settle/restY are recreated each render; re-run only for the inputs that move the sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, height, detent, sorted.length]);
  useEffect(() => () => anim.current?.stop(), []);

  const drag = useRef<{ id: number; startY: number; fromY: number; moved: boolean } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop(); // catch the sheet mid-flight
    drag.current = { id: e.pointerId, startY: e.clientY, fromY: y.get(), moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = d.fromY + (e.clientY - d.startY);
    if (Math.abs(e.clientY - d.startY) > 4) d.moved = true;
    const limit = restY(sorted.length - 1);
    y.set(raw < limit ? limit + rubberBand(raw - limit, height, rubber) : raw);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      // The header captures the pointer, so a tap on the grabber is handled here: it cycles the detents.
      if ((e.target as HTMLElement).closest("[data-grabber]")) setDetent((i) => (i + 1) % sorted.length);
      else settle(restY(detent));
      return;
    }
    const v = y.getVelocity();
    const projected = y.get() + v * PROJECT_S;
    // Dismiss on a hard flick down, or when the projection lands below the lowest detent's midpoint to closed.
    if (v > DISMISS_VELOCITY || projected > (restY(0) + height) / 2) {
      anim.current?.stop();
      anim.current = animate(y, height, spring(v));
      flung.current = height;
      setOpen(false);
      return;
    }
    let best = 0;
    sorted.forEach((_, i) => {
      if (Math.abs(restY(i) - projected) < Math.abs(restY(best) - projected)) best = i;
    });
    flung.current = best !== detent ? restY(best) : null;
    setDetent(best);
    settle(restY(best), v);
  };

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  const scrim = useTransform(y, [restY(sorted.length - 1), restY(Math.max(0, sorted.length - 2))], [0.32, 0]);
  const recede = useTransform(y, [restY(sorted.length - 1), restY(Math.max(0, sorted.length - 2))], [0.93, 1]);
  const atTop = detent === sorted.length - 1;

  return (
    <div
      ref={stage}
      className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] bg-background shadow-raised", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          close();
        }
      }}
    >
      {glass.svg}
      <motion.div className="absolute inset-0 origin-top overflow-hidden rounded-[2rem]" style={{ scale: sorted.length > 1 ? recede : 1 }}>
        {backdrop ?? <DefaultBackdrop />}
      </motion.div>
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-foreground" style={{ opacity: sorted.length > 1 ? scrim : 0 }} />

      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        tabIndex={open ? -1 : 0}
        aria-hidden={open}
        style={glass.style}
        className={cn(
          GLASS,
          "absolute bottom-4 start-1/2 flex h-11 -translate-x-1/2 items-center gap-2 rounded-full px-5 text-sm font-medium transition-opacity rtl:translate-x-1/2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          open && "pointer-events-none opacity-0",
        )}
      >
        <GlassRim />
        <Search className="size-4" /> {title}
      </button>

      <motion.div
        role="dialog"
        aria-label={title}
        aria-hidden={!open}
        style={{ y, height: height * top + 40, ...glass.style }}
        className={cn(GLASS, "absolute inset-x-1.5 top-0 flex flex-col rounded-t-[1.75rem] rounded-b-none")}
      >
        <GlassRim />
        <div className="relative shrink-0 cursor-grab touch-none select-none active:cursor-grabbing" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <button
            ref={grabber}
            type="button"
            tabIndex={open ? 0 : -1}
            aria-label={`Resize ${title.toLowerCase()} sheet`}
            onKeyDown={(e) => {
              const last = sorted.length - 1;
              if (e.key === "ArrowUp") setDetent((i) => Math.min(last, i + 1));
              else if (e.key === "ArrowDown") {
                if (detent === 0) close();
                else setDetent((i) => i - 1);
              } else return;
              e.preventDefault();
            }}
            data-grabber
            onClick={(e) => {
              if (e.detail === 0) setDetent((i) => (i + 1) % sorted.length); // keyboard activation
            }}
            className="mx-auto flex h-10 w-16 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="h-1.5 w-9 rounded-full bg-[color-mix(in_oklab,var(--foreground)_28%,transparent)]" />
          </button>
          <div className="-mt-2 flex items-center justify-between px-5 pb-1">
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={close}
              onPointerDown={(e) => e.stopPropagation()}
              className="flex size-10 items-center justify-center rounded-full text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Done
            </button>
          </div>
        </div>
        <div className={cn("relative min-h-0 flex-1 overscroll-contain", atTop ? "overflow-y-auto" : "overflow-hidden")} inert={!open}>
          {children ?? <DefaultBody />}
        </div>
      </motion.div>
    </div>
  );
}
