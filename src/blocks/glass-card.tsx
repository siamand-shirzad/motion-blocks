// Glass card: a Liquid Glass panel (iOS 26 widget style) that responds to the
// pointer. It tilts toward the cursor on soft springs, its content drifts a
// touch the other way for depth, and a specular sheen slides across the glass
// following the light, brightening the rim on the side nearest the pointer.
// On leave everything springs back to rest; a press sinks it slightly. With
// reduced motion it stays flat and only the sheen follows. The tilt is purely
// decorative: pass children (and your own buttons or links) for content.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { CloudSun, Sun, CloudRain, Cloud } from "lucide-react";

import { cn } from "@/lib/cn";

// ---- Liquid glass kit (inlined so this file stays self-contained) ---------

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

// ---- Card --------------------------------------------------------------------

export type GlassCardProps = {
  children?: ReactNode;
  /** Largest tilt in degrees. */
  tilt?: number;
  /** Strength of the moving sheen, 0 to 100. */
  sheen?: number;
  /** Backdrop blur in px. */
  blur?: number;
  /** Lensing strength of the rim in px (Chromium only). */
  refraction?: number;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

function WeatherSample() {
  const hours = [
    { t: "Now", Icon: CloudSun, d: 72 },
    { t: "2PM", Icon: Sun, d: 75 },
    { t: "3PM", Icon: Sun, d: 76 },
    { t: "4PM", Icon: Cloud, d: 73 },
    { t: "5PM", Icon: CloudRain, d: 68 },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold">Cupertino</p>
          <p dir="ltr" className="text-4xl font-light leading-none tracking-tight">72°</p>
        </div>
        <div className="text-end">
          <CloudSun className="ms-auto size-6" aria-hidden />
          <p className="mt-1 text-xs font-medium">Partly cloudy</p>
          <p dir="ltr" className="text-xs opacity-75">H:78° L:61°</p>
        </div>
      </div>
      <div dir="ltr" className="flex justify-between border-t border-foreground/10 pt-2.5">
        {hours.map(({ t, Icon, d }) => (
          <div key={t} className="flex flex-col items-center gap-1 text-xs">
            <span className="opacity-75">{t}</span>
            <Icon className="size-4" aria-hidden />
            <span className="font-medium">{d}°</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GlassCard({ children, tilt = 10, sheen = 60, blur = 16, refraction = 40, corner = 28, className }: GlassCardProps) {
  const reduce = useReducedMotion();
  const soft = { stiffness: 220, damping: 22 };
  const nx = useSpring(0, soft); // -1 … 1 across the card
  const ny = useSpring(0, soft);
  const press = useSpring(1, { stiffness: 500, damping: 30 });
  const lit = useSpring(0, { stiffness: 200, damping: 26 });
  const px = useMotionValue(50); // light position in %
  const py = useMotionValue(30);

  const rotateY = useTransform(nx, (v) => (reduce ? 0 : v * tilt));
  const rotateX = useTransform(ny, (v) => (reduce ? 0 : -v * tilt));
  const driftX = useTransform(nx, (v) => (reduce ? 0 : -v * 4));
  const driftY = useTransform(ny, (v) => (reduce ? 0 : -v * 4));
  const strength = sheen / 100;
  const sheenBg = useMotionTemplate`radial-gradient(70% 60% at ${px}% ${py}%, color-mix(in oklch, var(--card) ${Math.round(strength * 55)}%, transparent), transparent 70%)`;
  const rimBg = useMotionTemplate`radial-gradient(60% 60% at ${px}% ${py}%, color-mix(in oklch, var(--card) 95%, transparent), transparent 70%)`;

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    nx.set(x * 2 - 1);
    ny.set(y * 2 - 1);
    px.set(x * 100);
    py.set(y * 100);
    lit.set(1);
  };
  const onLeave = () => {
    nx.set(0);
    ny.set(0);
    lit.set(0);
    press.set(1);
  };

  return (
    <div className={cn("w-full max-w-72 [perspective:900px]", className)}>
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onPointerDown={() => press.set(0.97)}
        onPointerUp={() => press.set(1)}
        onPointerCancel={onLeave}
        className="relative text-foreground shadow-raised"
        style={{ rotateX, rotateY, scale: press, borderRadius: corner }}
      >
        <LiquidGlass radius={corner} blur={blur} refraction={refraction} />
        <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ borderRadius: corner, background: sheenBg, opacity: lit }} />
        {/* The rim brightens nearest the light: a masked ring painted with the moving gradient. */}
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderRadius: corner,
            padding: 1.5,
            background: rimBg,
            opacity: lit,
            WebkitMask: "linear-gradient(black, black) content-box, linear-gradient(black, black)",
            WebkitMaskComposite: "xor",
            mask: "linear-gradient(black, black) content-box exclude, linear-gradient(black, black)",
          }}
        />
        <motion.div className="relative p-5" style={{ x: driftX, y: driftY }}>
          {children ?? <WeatherSample />}
        </motion.div>
      </motion.div>
    </div>
  );
}
