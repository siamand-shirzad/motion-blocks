// Glass tab bar: the floating iOS 26 tab bar, a Liquid Glass capsule with an
// icon and label per tab and, optionally, a separate round glass search button.
// The selection lozenge flows between tabs like a drop of liquid: the edge
// facing the destination springs ahead and the far edge trails, so it
// elongates in the direction of travel, then settles. Press and drag across
// the bar to scrub through tabs (the lozenge follows your finger, rubber-bands
// at the ends and lands where the flick's momentum points). Icons dip on press.
// An ARIA tablist: arrows move the selection (mirrored in RTL), Home/End jump
// to the ends; the lozenge is measured from the real tabs, so RTL just works.

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { House, Library, Radio, Search, Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

// ---- Liquid glass kit (inlined so this file stays self-contained) ---------

function rubber(x: number, d: number) {
  return Math.sign(x) * (1 - 1 / ((Math.abs(x) * 0.55) / d + 1)) * d;
}

function canRefract() {
  if (typeof CSS === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return CSS.supports("backdrop-filter", "url(#x)") && /Chrome\//.test(ua) && !/Firefox\//.test(ua);
}

/** Displacement map: neutral inside, a ramp at the rim that pulls the backdrop inward. Values are data, not colours. */
function edgeMap(w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const e = Math.max(4, Math.min(22, Math.min(w, h) * 0.28));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="r" x2="1"><stop offset="0" stop-color="rgb(255,0,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="rgb(0,255,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${e / 2.4}"/></filter></defs><rect width="${w}" height="${h}" fill="url(#r)"/><rect width="${w}" height="${h}" fill="url(#g)" style="mix-blend-mode:screen"/><rect x="${e}" y="${e}" width="${Math.max(0, w - 2 * e)}" height="${Math.max(0, h - 2 * e)}" rx="${Math.max(0, r - e)}" fill="rgb(128,128,128)" filter="url(#b)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function LiquidGlass({ radius, blur = 12, refraction = 40, tint, className }: { radius: number; blur?: number; refraction?: number; tint?: string; className?: string }) {
  const id = `lg${useId().replace(/[^\w-]/g, "")}`;
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(canRefract());
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const on = lens && refraction > 0 && box.w > 0 && box.h > 0;
  const blurFilter = `blur(${blur}px) saturate(1.8)`;
  return (
    <span ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0", className)} style={{ borderRadius: radius }}>
      {on && (
        <svg className="absolute size-0">
          <filter id={id} x="0" y="0" width={box.w} height={box.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={edgeMap(box.w, box.h, radius)} x="0" y="0" width={box.w} height={box.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={refraction} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <span className="absolute inset-0" style={{ borderRadius: radius, backdropFilter: blurFilter, WebkitBackdropFilter: blurFilter, background: tint ?? "color-mix(in oklch, var(--card) 32%, transparent)" }} />
      {on && <span className="absolute inset-0" style={{ borderRadius: radius, backdropFilter: `url(#${id})` }} />}
      <span
        className="absolute inset-0"
        style={{
          borderRadius: radius,
          padding: 1,
          background: "linear-gradient(135deg, color-mix(in oklch, var(--card) 95%, transparent), color-mix(in oklch, var(--card) 15%, transparent) 40%, transparent 60%, color-mix(in oklch, var(--card) 70%, transparent))",
          WebkitMask: "linear-gradient(black, black) content-box, linear-gradient(black, black)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(black, black) content-box exclude, linear-gradient(black, black)",
        }}
      />
      <span className="absolute inset-0" style={{ borderRadius: radius, boxShadow: "inset 0 1px 1px color-mix(in oklch, var(--card) 60%, transparent), inset 0 -2px 6px color-mix(in oklch, var(--foreground) 6%, transparent)" }} />
    </span>
  );
}

// ---- Tab bar -----------------------------------------------------------------

export type GlassTab = { id: string; label: string; icon: ReactNode };

export type GlassTabBarProps = {
  tabs?: GlassTab[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  /** Accessible name of the tab list. */
  label?: string;
  /** Show the round search button beside the bar (iOS 26 style). */
  search?: boolean;
  onSearch?: () => void;
  /** How far the lozenge elongates in flight, 0 (rigid) to 100. */
  stretch?: number;
  /** How lively the landing is, 0 (none) to 100. */
  bounce?: number;
  /** Lensing strength of the glass rim in px (Chromium only). */
  refraction?: number;
  /** Id prefix of the panels the tabs control (`${panelPrefix}-${tab.id}`). */
  panelPrefix?: string;
  className?: string;
};

const DEFAULT_TABS: GlassTab[] = [
  { id: "home", label: "Home", icon: <House /> },
  { id: "new", label: "New", icon: <Sparkles /> },
  { id: "radio", label: "Radio", icon: <Radio /> },
  { id: "library", label: "Library", icon: <Library /> },
];

type Rect = { left: number; width: number };

export function GlassTabBar({
  tabs = DEFAULT_TABS,
  value: controlled,
  defaultValue,
  onValueChange,
  label = "Sections",
  search = true,
  onSearch,
  stretch = 65,
  bounce = 35,
  refraction = 34,
  panelPrefix,
  className,
}: GlassTabBarProps) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultValue ?? tabs[0]?.id);
  const value = controlled ?? inner;
  const index = Math.max(0, tabs.findIndex((t) => t.id === value));
  const [pressedTab, setPressedTab] = useState<number | null>(null);

  const bar = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const rects = useRef<Rect[]>([]);
  const a = useMotionValue(0);
  const b = useMotionValue(0);
  const width = useTransform(() => Math.max(0, b.get() - a.get()));
  const restWidth = useRef(0);
  const pressed = useSpring(0, reduce ? { stiffness: 700, damping: 70 } : { stiffness: 480, damping: 30 });
  const scaleY = useTransform(() => {
    const over = restWidth.current > 0 ? Math.max(0, width.get() / restWidth.current - 1) : 0;
    return (1 + pressed.get() * 0.1) * (1 - Math.min(0.16, over * 0.22));
  });
  const fill = useTransform(pressed, [0, 1], [1, 0.3]);

  const measure = () => {
    const host = bar.current;
    if (!host) return;
    const origin = host.getBoundingClientRect().left;
    rects.current = buttons.current.map((el) => {
      const r = el?.getBoundingClientRect();
      return r ? { left: r.left - origin, width: r.width } : { left: 0, width: 0 };
    });
  };
  const springFor = (k: number) => {
    const zeta = reduce ? 1 : 1 - (bounce / 100) * 0.55;
    return { type: "spring" as const, stiffness: k, damping: 2 * Math.sqrt(k) * zeta };
  };
  const moveTo = (i: number, velocity?: number) => {
    const r = rects.current[i];
    if (!r) return;
    restWidth.current = r.width;
    if (reduce) {
      animate(a, r.left, springFor(700));
      animate(b, r.left + r.width, springFor(700));
      return;
    }
    const forward = r.left + r.width / 2 > (a.get() + b.get()) / 2;
    const fast = springFor(600);
    const slow = springFor(600 * (1 - 0.72 * (stretch / 100)));
    animate(forward ? b : a, forward ? r.left + r.width : r.left, { ...fast, ...(velocity === undefined ? {} : { velocity }) });
    animate(forward ? a : b, forward ? r.left : r.left + r.width, { ...slow, ...(velocity === undefined ? {} : { velocity: velocity * 0.6 }) });
  };

  const placed = useRef(false);
  const pendingVelocity = useRef<number | undefined>(undefined);
  const indexRef = useRef(index);
  indexRef.current = index;
  useLayoutEffect(() => {
    measure();
    const r = rects.current[index];
    if (!r) return;
    if (!placed.current) {
      placed.current = true;
      restWidth.current = r.width;
      a.set(r.left);
      b.set(r.left + r.width);
    } else if (!drag.current) {
      moveTo(index, pendingVelocity.current);
      pendingVelocity.current = undefined;
    }
    // moveTo/measure read refs only; the lozenge moves when the selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, tabs.length]);
  useEffect(() => {
    const host = bar.current;
    if (!host) return;
    const ro = new ResizeObserver(() => {
      measure();
      const r = rects.current[indexRef.current];
      if (r && !drag.current) {
        restWidth.current = r.width;
        a.set(r.left);
        b.set(r.left + r.width);
      }
    });
    ro.observe(host);
    return () => ro.disconnect();
    // Observer set up once; it reads the live index from a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (i: number, velocity?: number) => {
    const next = tabs[i];
    if (!next) return;
    if (i === index) return moveTo(i, velocity);
    pendingVelocity.current = velocity;
    setInner(next.id);
    onValueChange?.(next.id);
  };

  const nearest = (centre: number) => {
    let best = 0;
    rects.current.forEach((r, i) => {
      const c = r.left + r.width / 2;
      const bc = rects.current[best].left + rects.current[best].width / 2;
      if (Math.abs(c - centre) < Math.abs(bc - centre)) best = i;
    });
    return best;
  };

  // Press anywhere on the bar and scrub: the lozenge jumps under the finger and follows it.
  const drag = useRef<{ id: number; startX: number; w: number; moved: boolean; samples: { x: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const host = bar.current;
    if (!host) return;
    measure();
    const px = e.clientX - host.getBoundingClientRect().left;
    const under = nearest(px);
    setPressedTab(under);
    drag.current = { id: e.pointerId, startX: e.clientX, w: rects.current[under]?.width ?? b.get() - a.get(), moved: false, samples: [] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const host = bar.current;
    if (!d || d.id !== e.pointerId || !host) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.startX) < 6) return;
      d.moved = true;
      a.stop();
      b.stop();
      e.currentTarget.setPointerCapture(e.pointerId);
      pressed.set(1);
    }
    const list = rects.current;
    const min = list[0].left;
    const max = list[list.length - 1].left + list[list.length - 1].width - d.w;
    const raw = e.clientX - host.getBoundingClientRect().left - d.w / 2;
    const left = raw < min ? min + rubber(raw - min, 16) : raw > max ? max + rubber(raw - max, 16) : raw;
    // Follow the finger on a tight spring so the jump to it still feels liquid.
    animate(a, left, reduce ? { duration: 0 } : { type: "spring", stiffness: 900, damping: 60 });
    animate(b, left + d.w, reduce ? { duration: 0 } : { type: "spring", stiffness: 700, damping: 50 });
    setPressedTab(nearest(left + d.w / 2));
    d.samples = [...d.samples.slice(-5), { x: left, t: e.timeStamp }];
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    setPressedTab(null);
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return; // A tap: the tab's click selects it.
    pressed.set(0);
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = first && last ? (last.t - first.t) / 1000 : 0;
    const velocity = dt > 0 ? (last.x - first.x) / dt : 0;
    select(nearest(a.get() + d.w / 2 + velocity * 0.2), velocity);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    let next = index;
    if (e.key in step) next = (index + step[e.key] + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    select(next);
    buttons.current[next]?.focus();
  };

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <div
        ref={bar}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="relative flex touch-pan-y select-none rounded-full p-1 shadow-raised"
      >
        <LiquidGlass radius={999} blur={14} refraction={refraction} />
        <motion.span aria-hidden className="absolute inset-y-1 left-0 rounded-full" style={{ x: a, width, scaleY }}>
          <motion.span className="absolute inset-0 rounded-full" style={{ opacity: fill, background: "color-mix(in oklch, var(--foreground) 10%, transparent)" }} />
          <span className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 1px 1px color-mix(in oklch, var(--card) 70%, transparent), inset 0 0 0 1px color-mix(in oklch, var(--card) 25%, transparent)" }} />
        </motion.span>
        {tabs.map((t, i) => {
          const selected = i === index;
          return (
            <button
              key={t.id}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={panelPrefix ? `${panelPrefix}-tab-${t.id}` : undefined}
              aria-selected={selected}
              aria-controls={panelPrefix ? `${panelPrefix}-${t.id}` : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => {
                if (!drag.current?.moved) select(i);
              }}
              className={cn(
                "relative z-10 flex h-[3.25rem] w-[4.25rem] flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] font-medium outline-none transition-colors duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                selected ? "text-primary" : "text-foreground/75",
              )}
            >
              <motion.span
                className="flex [&_svg]:size-[1.35rem]"
                animate={{ scale: pressedTab === i ? 0.86 : 1, y: pressedTab === i ? 1 : 0 }}
                transition={{ type: "spring", stiffness: 520, damping: reduce ? 60 : 22 }}
              >
                {t.icon}
              </motion.span>
              <span className={selected ? "font-semibold" : undefined}>{t.label}</span>
            </button>
          );
        })}
      </div>
      {search && (
        <motion.button
          type="button"
          aria-label="Search"
          onClick={onSearch}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 520, damping: reduce ? 60 : 20 }}
          className="relative flex size-[3.75rem] shrink-0 items-center justify-center rounded-full text-foreground shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <LiquidGlass radius={999} blur={14} refraction={refraction} />
          <Search className="relative size-[1.35rem]" />
        </motion.button>
      )}
    </div>
  );
}
