// Glass slider: the iOS 26 slider. A thin track with a solid pill thumb; grab
// it (or press anywhere on the track, and the thumb springs under your finger)
// and the thumb swells into a clear Liquid Glass droplet you can see the fill
// through, stretching along its path as it moves. Pull past either end and it
// rubber-bands with iOS resistance, then springs back. With coarse steps the
// release velocity is projected forward (0.2 s of momentum) to choose the
// detent it lands on, and the landing spring keeps that velocity.
// The thumb is a role="slider" with full keyboard support (arrows mirrored in
// RTL, PageUp/PageDown, Home/End); the fill and thumb mirror in RTL.

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from "motion/react";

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

// ---- Slider ------------------------------------------------------------------

export type GlassSliderProps = {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Accessible name. */
  label?: string;
  /** Formats the value for screen readers. */
  valueText?: (value: number) => string;
  /** Icons at the start and end of the track. */
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  /** How much the thumb swells while held, 0–80 %. */
  lift?: number;
  /** How lively landings and snap-backs are, 0 (none) to 100. */
  bounce?: number;
  /** Lensing strength of the held droplet in px (Chromium only). */
  refraction?: number;
  disabled?: boolean;
  className?: string;
};

const THUMB_W = 36;
const THUMB_H = 24;

export function GlassSlider({
  value: controlled,
  defaultValue = 40,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  label = "Volume",
  valueText,
  startIcon,
  endIcon,
  lift = 45,
  bounce = 40,
  refraction = 30,
  disabled,
  className,
}: GlassSliderProps) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const span = max - min || 1;
  const clampValue = (v: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));

  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const sign = useMotionValue(1);
  const pos = useMotionValue(0); // px from the start of the track
  const pressed = useSpring(0, reduce ? { stiffness: 700, damping: 70 } : { stiffness: 500, damping: 30 });
  const speed = useVelocity(pos);
  const stretch = useTransform(speed, (v) => (reduce ? 1 : 1 + Math.min(0.35, Math.abs(v) / 1800)));
  const grow = lift / 100;
  const scaleX = useTransform(() => (1 + pressed.get() * grow) * stretch.get());
  const scaleY = useTransform(() => (1 + pressed.get() * grow) / Math.sqrt(stretch.get()));
  const thumbX = useTransform(() => sign.get() * (pos.get() - THUMB_W / 2));
  const fillW = useTransform(() => Math.max(0, Math.min(width, pos.get())));
  const solid = useTransform(pressed, [0, 1], [1, 0.05]);

  const toPx = (v: number) => ((v - min) / span) * width;
  const toValue = (px: number) => min + (px / (width || 1)) * span;

  // Direction can change at runtime (a dir toggle), so read it on every render.
  useLayoutEffect(() => {
    if (track.current) sign.set(getComputedStyle(track.current).direction === "rtl" ? -1 : 1);
  });
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
    ro.observe(el);
    setWidth(el.offsetWidth);
    return () => ro.disconnect();
  }, [sign]);

  const aimed = useRef<number | null>(null);
  const measuredWidth = useRef(0);
  const springTo = (px: number, velocity?: number) => {
    aimed.current = px;
    return animate(pos, px, reduce ? { type: "spring", stiffness: 700, damping: 70 } : { type: "spring", stiffness: 420, damping: Math.max(14, 34 - bounce * 0.2), ...(velocity === undefined ? {} : { velocity }) });
  };

  // Keep the thumb on the value when it changes from outside or the track resizes.
  useEffect(() => {
    const px = toPx(value);
    if (drag.current) return;
    if (aimed.current === null || measuredWidth.current !== width) {
      // First measure or a resize: place the thumb, don't fly it in.
      measuredWidth.current = width;
      aimed.current = px;
      pos.jump(px);
    } else if (Math.abs(px - aimed.current) > 0.5) springTo(px);
    // springTo/toPx are recreated each render; value and width are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, width]);

  const emit = (v: number) => {
    const next = clampValue(v);
    if (next === live.current) return;
    live.current = next;
    setInner(next);
    onValueChange?.(next);
  };
  const live = useRef(value);
  live.current = value;

  const drag = useRef<{ id: number; startX: number; startPos: number; samples: { x: number; t: number }[] } | null>(null);
  const pxFromPointer = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return sign.get() === 1 ? clientX - r.left : r.right - clientX;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || !track.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    thumb.current?.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = pxFromPointer(e.clientX);
    const onThumb = Math.abs(at - pos.get()) <= THUMB_W / 2 + 4;
    // Pressing the track springs the thumb under the finger; then it follows.
    const startPos = onThumb ? pos.get() : Math.max(0, Math.min(width, at));
    if (!onThumb) {
      springTo(startPos);
      emit(toValue(startPos));
    } else pos.stop();
    drag.current = { id: e.pointerId, startX: e.clientX, startPos, samples: [{ x: startPos, t: e.timeStamp }] };
    pressed.set(1);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = d.startPos + (e.clientX - d.startX) * sign.get();
    const px = raw < 0 ? rubber(raw, 26) : raw > width ? width + rubber(raw - width, 26) : raw;
    // A tight spring rather than a hard set, so catching a moving thumb stays smooth.
    animate(pos, px, reduce ? { duration: 0 } : { type: "spring", stiffness: 1400, damping: 80 });
    d.samples = [...d.samples.slice(-5), { x: raw, t: e.timeStamp }];
    emit(toValue(Math.max(0, Math.min(width, raw))));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    pressed.set(0);
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0 && e.timeStamp - last.t < 80 ? (last.x - first.x) / dt : 0;
    const here = Math.max(0, Math.min(width, last.x));
    // Coarse steps behave like detents: project the flick and land on the nearest one.
    const coarse = step / span >= 0.05;
    const target = clampValue(toValue(coarse ? here + velocity * 0.2 : here));
    emit(target);
    springTo(toPx(target), velocity);
  };

  const thumb = useRef<HTMLSpanElement>(null);
  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    const rtl = sign.get() === -1;
    const big = Math.max(step, span / 10);
    const map: Record<string, number> = { ArrowUp: step, ArrowDown: -step, ArrowRight: rtl ? -step : step, ArrowLeft: rtl ? step : -step, PageUp: big, PageDown: -big };
    let next: number | null = null;
    if (e.key in map) next = value + map[e.key];
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next === null) return;
    e.preventDefault();
    emit(next);
  };

  return (
    <div className={cn("flex w-full items-center gap-3", disabled && "opacity-45", className)}>
      {startIcon && <span className="flex shrink-0 text-foreground/70 [&_svg]:size-4">{startIcon}</span>}
      <div
        className={cn("relative flex h-10 flex-1 touch-pan-y select-none items-center", !disabled && "cursor-pointer")}
        style={{ paddingInline: THUMB_W / 2 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={track} className="relative h-1.5 w-full rounded-full" style={{ background: "color-mix(in oklch, var(--foreground) 18%, transparent)" }}>
          <motion.div className="absolute inset-y-0 start-0 rounded-full bg-primary" style={{ width: fillW }} />
          <motion.span
            ref={thumb}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={valueText?.(value)}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown}
            className="absolute start-0 top-1/2 -mt-3 rounded-full shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            style={{ width: THUMB_W, height: THUMB_H, x: thumbX, scaleX, scaleY }}
          >
            <LiquidGlass radius={THUMB_H / 2} blur={1.5} refraction={refraction} tint="color-mix(in oklch, var(--card) 8%, transparent)" />
            <motion.span className="absolute inset-0 rounded-full bg-card" style={{ opacity: solid }} />
          </motion.span>
        </div>
      </div>
      {endIcon && <span className="flex shrink-0 text-foreground/70 [&_svg]:size-4">{endIcon}</span>}
    </div>
  );
}
