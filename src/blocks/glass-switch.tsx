// Glass switch: the iOS 26 toggle. At rest the thumb is a solid pill; press it
// and it swells into a clear Liquid Glass droplet that floats over the track
// (blur, specular rim and, in Chromium, a lensing edge). Tap to flip, or drag
// the droplet: it follows the finger, rubber-bands past either end, stretches
// with its speed, and on release projects its momentum to decide which side to
// land on, then springs there carrying the release velocity. A drag can be
// caught again mid-flight. It is a real <button role="switch"> with
// aria-checked, so Space and Enter toggle it; in RTL "on" sits at the left.

import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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

// ---- Switch ----------------------------------------------------------------

export type GlassSwitchProps = {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Accessible name. */
  label?: string;
  /** Colour of the track when on. */
  tone?: "success" | "primary";
  /** How lively the landing is, 0 (none) to 100. */
  bounce?: number;
  /** Lensing strength of the lifted droplet, in px (Chromium only). */
  refraction?: number;
  /** How much the thumb swells while pressed, 0–60 %. */
  lift?: number;
  disabled?: boolean;
  className?: string;
};

const TRACK_W = 64;
const TRACK_H = 30;
const THUMB_W = 40;
const THUMB_H = 26;
const PAD = 2;
const TRAVEL = TRACK_W - THUMB_W - PAD * 2;
const TAP_SLOP = 3;

export function GlassSwitch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label = "Toggle",
  tone = "success",
  bounce = 40,
  refraction = 30,
  lift = 35,
  disabled,
  className,
}: GlassSwitchProps) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;

  const x = useMotionValue(on ? TRAVEL : 0);
  const sign = useMotionValue(1);
  const pressed = useSpring(0, reduce ? { stiffness: 700, damping: 70 } : { stiffness: 520, damping: 30 });
  const speed = useVelocity(x);
  // A moving droplet stretches along its path and thins across it, keeping its volume.
  const stretch = useTransform(speed, (v) => (reduce ? 1 : 1 + Math.min(0.4, Math.abs(v) / 1500)));
  const grow = lift / 100;
  const scaleX = useTransform(() => (1 + pressed.get() * grow) * stretch.get());
  const scaleY = useTransform(() => (1 + pressed.get() * grow) / Math.sqrt(stretch.get()));
  const tx = useTransform(() => x.get() * sign.get());
  const fill = useTransform(x, [0, TRAVEL], [0, 1]);
  const solid = useTransform(pressed, [0, 1], [1, 0.06]);

  const btn = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (btn.current) sign.set(getComputedStyle(btn.current).direction === "rtl" ? -1 : 1);
  });

  const target = useRef(on);
  const settle = (next: boolean, velocity?: number) => {
    target.current = next;
    animate(x, next ? TRAVEL : 0, reduce ? { type: "spring", stiffness: 600, damping: 60 } : { type: "spring", stiffness: 430, damping: Math.max(14, 32 - bounce * 0.18), ...(velocity === undefined ? {} : { velocity }) });
  };
  // Follow outside changes to `checked`.
  useEffect(() => {
    if (!drag.current && target.current !== on) settle(on);
  });

  const commit = (next: boolean) => {
    if (next === on) return;
    setInner(next);
    onCheckedChange?.(next);
  };

  const drag = useRef<{ id: number; start: number; x0: number; moved: boolean; samples: { x: number; t: number }[] } | null>(null);
  const skipClick = useRef(false);

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    x.stop();
    skipClick.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, start: e.clientX, x0: x.get(), moved: false, samples: [{ x: x.get(), t: e.timeStamp }] };
    pressed.set(1);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = (e.clientX - d.start) * sign.get();
    if (Math.abs(dx) > TAP_SLOP) d.moved = true;
    const raw = d.x0 + dx;
    const v = raw < 0 ? rubber(raw, 14) : raw > TRAVEL ? TRAVEL + rubber(raw - TRAVEL, 14) : raw;
    x.set(v);
    d.samples = [...d.samples.slice(-5), { x: v, t: e.timeStamp }];
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    pressed.set(0);
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) return; // A tap: the click handler flips it.
    skipClick.current = true;
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0 ? (last.x - first.x) / dt : 0;
    // Project where the flick would coast to (0.2 s of deceleration) and land on that side.
    const next = x.get() + velocity * 0.2 > TRAVEL / 2;
    commit(next);
    settle(next, velocity);
  };

  const trackColor = tone === "success" ? "var(--success)" : "var(--primary)";

  return (
    <button
      ref={btn}
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null;
        pressed.set(0);
        settle(on);
      }}
      onClick={() => {
        if (skipClick.current) {
          skipClick.current = false;
          return;
        }
        const next = !on;
        commit(next);
        settle(next);
      }}
      className={cn(
        "group relative inline-flex h-10 shrink-0 touch-none select-none items-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45",
        className,
      )}
      style={{ width: TRACK_W + 8, paddingInline: 4 }}
    >
      <span className="relative block rounded-full" style={{ width: TRACK_W, height: TRACK_H, background: "color-mix(in oklch, var(--foreground) 16%, transparent)" }}>
        <motion.span className="absolute inset-0 rounded-full" style={{ background: trackColor, opacity: fill }} />
        <motion.span
          className="absolute top-[2px] start-[2px] rounded-full shadow-raised"
          style={{ width: THUMB_W, height: THUMB_H, x: tx, scaleX, scaleY }}
        >
          <LiquidGlass radius={THUMB_H / 2} blur={2} refraction={refraction} tint="color-mix(in oklch, var(--card) 10%, transparent)" />
          <motion.span className="absolute inset-0 rounded-full bg-card" style={{ opacity: solid }} />
        </motion.span>
      </span>
    </button>
  );
}
