// Glass segmented control: an iOS 26 segmented picker on a Liquid Glass bar.
// The selection lozenge moves like liquid: its leading edge springs ahead and
// its trailing edge catches up, so it elongates in the direction of travel
// (and thins a touch) before settling. Press the selected lozenge and it
// swells; drag it along the bar (rubber-banding past the ends) and let go: the
// release velocity is projected forward to choose the segment it lands on, and
// that velocity carries into the landing spring. Tapping another segment moves
// there directly; every move can be caught and reversed mid-flight.
// A radiogroup with roving focus: arrows move the choice (mirrored in RTL),
// Home/End jump to the ends. The lozenge is measured from the real buttons, so
// it lines up in RTL and with any label widths.

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";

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

// ---- Segmented control -----------------------------------------------------

export type GlassSegment = { value: string; label: string; icon?: ReactNode };

export type GlassSegmentedProps = {
  options?: GlassSegment[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Accessible name of the group. */
  label?: string;
  /** How far the lozenge elongates in flight, 0 (rigid) to 100. */
  stretch?: number;
  /** How lively the landing is, 0 (none) to 100. */
  bounce?: number;
  /** Backdrop blur of the bar in px. */
  blur?: number;
  /** Lensing strength of the bar's rim in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const DEFAULT_OPTIONS: GlassSegment[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

type Rect = { left: number; width: number };

export function GlassSegmented({
  options = DEFAULT_OPTIONS,
  value: controlled,
  defaultValue,
  onValueChange,
  label = "Range",
  stretch = 60,
  bounce = 35,
  blur = 14,
  refraction = 30,
  className,
}: GlassSegmentedProps) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const value = controlled ?? inner;
  const index = Math.max(0, options.findIndex((o) => o.value === value));

  const bar = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const rects = useRef<Rect[]>([]);

  // The lozenge is two edges on their own springs; the gap between them is its width.
  const a = useMotionValue(0);
  const b = useMotionValue(0);
  const width = useTransform(() => Math.max(0, b.get() - a.get()));
  const pressed = useSpring(0, reduce ? { stiffness: 700, damping: 70 } : { stiffness: 480, damping: 30 });
  const restWidth = useRef(0);
  // Longer than its resting width = in flight: thin it a little, like a stretched drop.
  const scaleY = useTransform(() => {
    const over = restWidth.current > 0 ? Math.max(0, width.get() / restWidth.current - 1) : 0;
    return (1 + pressed.get() * 0.12) * (1 - Math.min(0.14, over * 0.25));
  });
  const scaleX = useTransform(() => 1 + pressed.get() * 0.06);
  const fillOpacity = useTransform(pressed, [0, 1], [1, 0.35]);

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
    const fast = springFor(620);
    const slow = springFor(620 * (1 - 0.72 * (stretch / 100)));
    const forward = r.left + r.width / 2 > (a.get() + b.get()) / 2;
    // The edge facing the destination leads; the other trails, so the drop elongates.
    animate(forward ? b : a, forward ? r.left + r.width : r.left, { ...fast, ...(velocity === undefined ? {} : { velocity }) });
    animate(forward ? a : b, forward ? r.left : r.left + r.width, { ...slow, ...(velocity === undefined ? {} : { velocity: velocity * 0.6 }) });
  };

  // First measure snaps; later index changes animate; resizes re-measure and snap.
  const placed = useRef(false);
  const pendingVelocity = useRef<number | undefined>(undefined);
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
      // A drag release hands over its velocity so the landing keeps the flick's momentum.
      moveTo(index, pendingVelocity.current);
      pendingVelocity.current = undefined;
    }
    // `moveTo` and `measure` read refs only; re-run when the selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, options.length]);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const indexRef = useRef(index);
  indexRef.current = index;

  const select = (i: number, velocity?: number) => {
    const next = options[i];
    if (!next) return;
    if (next.value !== value) {
      setInner(next.value);
      onValueChange?.(next.value);
    }
    if (i === index) moveTo(i, velocity);
    else pendingVelocity.current = velocity;
  };

  // Grab the selected lozenge and slide it.
  const drag = useRef<{ id: number; offset: number; w: number; startX: number; moved: boolean; samples: { x: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const host = bar.current;
    if (!host) return;
    measure();
    const px = e.clientX - host.getBoundingClientRect().left;
    if (px < a.get() - 4 || px > b.get() + 4) return; // Not on the lozenge: the tap selects normally.
    a.stop();
    b.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    const w = b.get() - a.get();
    drag.current = { id: e.pointerId, offset: px - a.get(), w, startX: e.clientX, moved: false, samples: [{ x: a.get(), t: e.timeStamp }] };
    pressed.set(1);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const host = bar.current;
    if (!d || d.id !== e.pointerId || !host) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < 4) return;
    d.moved = true;
    const list = rects.current;
    const min = list[0].left;
    const max = list[list.length - 1].left + list[list.length - 1].width - d.w;
    const raw = e.clientX - host.getBoundingClientRect().left - d.offset;
    const left = raw < min ? min + rubber(raw - min, 18) : raw > max ? max + rubber(raw - max, 18) : raw;
    a.set(left);
    b.set(left + d.w);
    d.samples = [...d.samples.slice(-5), { x: left, t: e.timeStamp }];
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    pressed.set(0);
    const host = bar.current;
    if (!d.moved && host) {
      // A tap on the lozenge (even mid-flight): choose the segment under the finger.
      const px = e.clientX - host.getBoundingClientRect().left;
      const hit = rects.current.findIndex((r) => px >= r.left && px <= r.left + r.width);
      select(hit >= 0 ? hit : index);
      return;
    }
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0 ? (last.x - first.x) / dt : 0;
    // Project 0.2 s of momentum, then land on the nearest segment centre.
    const centre = a.get() + d.w / 2 + velocity * 0.2;
    let best = 0;
    rects.current.forEach((r, i) => {
      if (Math.abs(r.left + r.width / 2 - centre) < Math.abs(rects.current[best].left + rects.current[best].width / 2 - centre)) best = i;
    });
    select(best, velocity);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 };
    let next = index;
    if (e.key in step) next = (index + step[e.key] + options.length) % options.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    else return;
    e.preventDefault();
    select(next);
    buttons.current[next]?.focus();
  };

  return (
    <div
      ref={bar}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={cn("relative inline-grid touch-pan-y select-none grid-flow-col auto-cols-fr rounded-full p-1 shadow-raised", className)}
    >
      <LiquidGlass radius={999} blur={blur} refraction={refraction} />
      <motion.span
        aria-hidden
        className="absolute inset-y-1 left-0 rounded-full shadow-card"
        style={{ x: a, width, scaleX, scaleY }}
      >
        <motion.span className="absolute inset-0 rounded-full" style={{ opacity: fillOpacity, background: "color-mix(in oklch, var(--card) 78%, transparent)" }} />
        <span className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 1px 1px color-mix(in oklch, var(--card) 90%, transparent), inset 0 0 0 1px color-mix(in oklch, var(--foreground) 6%, transparent)" }} />
      </motion.span>
      {options.map((o, i) => {
        const selected = i === index;
        return (
          <button
            key={o.value}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => select(i)}
            className={cn(
              "relative z-10 flex h-10 min-w-14 items-center justify-center gap-1.5 rounded-full px-3 text-sm outline-none transition-colors duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/50",
              selected ? "font-semibold text-foreground" : "font-medium text-foreground/70 hover:text-foreground",
            )}
          >
            {o.icon && <span className="flex [&_svg]:size-4">{o.icon}</span>}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
