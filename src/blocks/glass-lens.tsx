// Glass lens: a draggable droplet of Liquid Glass that magnifies whatever it
// floats over. The magnified view is a second, scaled copy of the content kept
// in register with the lens, so it works in every browser; in Chromium the
// rim also bends the image like the thick edge of a real lens. Drag it and it
// wobbles like liquid, stretching along its direction of travel; flick it and
// it coasts with iOS-style deceleration and bounces softly off the edges,
// rubber-banding if you pull it past them. Catch it mid-glide at any time.
// Keyboard: the lens is focusable; arrows move it (Shift for bigger steps).
// The magnified copy is aria-hidden and inert, so content is read once (avoid ids
// inside the content, since the copy repeats them). Positions are physical, so RTL is fine.

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, useVelocity } from "motion/react";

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

// ---- Lens --------------------------------------------------------------------

export type GlassLensProps = {
  /** The content to magnify. */
  children?: ReactNode;
  /** Diameter of the lens in px. */
  size?: number;
  /** Magnification, 1 to 3. */
  zoom?: number;
  /** Lensing strength of the rim in px (Chromium only). */
  refraction?: number;
  /** How much the droplet stretches while moving, 0 (rigid) to 100. */
  wobble?: number;
  className?: string;
};

function SampleContent() {
  return (
    <div className="flex size-full flex-col gap-2 bg-card p-4 text-start">
      <div className="flex items-center gap-2">
        <span className="size-8 rounded-full" style={{ background: "conic-gradient(var(--chart-1), var(--chart-2), var(--chart-3), var(--chart-4), var(--chart-5), var(--chart-1))" }} />
        <div>
          <p className="text-xs font-semibold">Field notes · Issue 14</p>
          <p className="text-[0.625rem] text-muted-foreground">Printed in 7-point type, so bring a lens</p>
        </div>
      </div>
      <div className="h-14 rounded-lg" style={{ background: "linear-gradient(100deg, var(--chart-2), var(--chart-1) 40%, var(--chart-4) 70%, var(--chart-3))" }} />
      <p className="text-[0.5625rem] leading-snug text-muted-foreground">
        The tide pools at Point Lobos hold more than two hundred species. Anemones close when touched, hermit crabs trade shells by
        size, and the ochre sea star, once nearly lost, is slowly returning to the granite shelves north of Weston Beach.
      </p>
      <div dir="ltr" className="flex gap-1.5">
        {["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"].map((c) => (
          <span key={c} className="h-3 flex-1 rounded-sm" style={{ background: `var(${c})` }} />
        ))}
      </div>
    </div>
  );
}

export function GlassLens({ children, size = 104, zoom = 1.8, refraction = 36, wobble = 50, className }: GlassLensProps) {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const x = useMotionValue(0); // lens top-left within the host
  const y = useMotionValue(0);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => setBox({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!box.w) return;
    const maxX = Math.max(0, box.w - size);
    const maxY = Math.max(0, box.h - size);
    if (!placed.current) {
      placed.current = true;
      x.set(maxX * 0.62);
      y.set(maxY * 0.45);
    } else {
      x.set(Math.min(maxX, Math.max(0, x.get())));
      y.set(Math.min(maxY, Math.max(0, y.get())));
    }
  }, [box.w, box.h, size, x, y]);

  // The copy inside is scaled about the lens centre: the point under the centre stays put.
  const innerX = useTransform(() => size / 2 - (x.get() + size / 2) * zoom);
  const innerY = useTransform(() => size / 2 - (y.get() + size / 2) * zoom);

  // Liquid wobble from velocity: stretch along the motion, thin across it.
  const vx = useVelocity(x);
  const vy = useVelocity(y);
  const k = reduce ? 0 : wobble / 100;
  const scaleX = useTransform(() => 1 + k * (Math.min(0.28, Math.abs(vx.get()) / 2400) - Math.min(0.14, Math.abs(vy.get()) / 4800)));
  const scaleY = useTransform(() => 1 + k * (Math.min(0.28, Math.abs(vy.get()) / 2400) - Math.min(0.14, Math.abs(vx.get()) / 4800)));

  const bounds = () => ({ maxX: Math.max(0, box.w - size), maxY: Math.max(0, box.h - size) });
  const glide = (v: typeof x, velocity: number, max: number) => {
    if (reduce) {
      animate(v, Math.min(max, Math.max(0, v.get())), { type: "spring", stiffness: 600, damping: 60 });
      return;
    }
    // iOS-like deceleration toward a projected rest, bouncing softly off the edges.
    animate(v, v.get(), { type: "inertia", velocity, power: 0.25, timeConstant: 280, min: 0, max, bounceStiffness: 380, bounceDamping: 28 });
  };

  const drag = useRef<{ id: number; sx: number; sy: number; x0: number; y0: number; samples: { x: number; y: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    x.stop();
    y.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: x.get(), y0: y.get(), samples: [{ x: x.get(), y: y.get(), t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const { maxX, maxY } = bounds();
    const band = (raw: number, max: number) => (raw < 0 ? rubber(raw, size * 0.4) : raw > max ? max + rubber(raw - max, size * 0.4) : raw);
    const nx = band(d.x0 + e.clientX - d.sx, maxX);
    const ny = band(d.y0 + e.clientY - d.sy, maxY);
    x.set(nx);
    y.set(ny);
    d.samples = [...d.samples.slice(-5), { x: nx, y: ny, t: e.timeStamp }];
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const fresh = dt > 0 && e.timeStamp - last.t < 80;
    const { maxX, maxY } = bounds();
    glide(x, fresh ? (last.x - first.x) / dt : 0, maxX);
    glide(y, fresh ? (last.y - first.y) / dt : 0, maxY);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 10;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    const { maxX, maxY } = bounds();
    const spring = reduce ? { type: "spring" as const, stiffness: 600, damping: 60 } : { type: "spring" as const, stiffness: 420, damping: 30 };
    animate(x, Math.min(maxX, Math.max(0, x.get() + m[0])), spring);
    animate(y, Math.min(maxY, Math.max(0, y.get() + m[1])), spring);
  };

  const content = children ?? <SampleContent />;

  return (
    <div ref={host} className={cn("relative isolate h-56 w-full select-none overflow-hidden", className)}>
      {content}
      <motion.div
        role="group"
        aria-roledescription="magnifier"
        aria-label="Magnifying glass. Drag it, or use the arrow keys to move it."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="absolute left-0 top-0 cursor-grab touch-none rounded-full shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
        style={{ width: size, height: size, x, y, scaleX, scaleY }}
      >
        <div aria-hidden inert className="absolute inset-0 overflow-hidden rounded-full">
          <motion.div className="absolute left-0 top-0 origin-top-left" style={{ width: box.w, height: box.h, x: innerX, y: innerY, scale: zoom }}>
            {content}
          </motion.div>
        </div>
        <LiquidGlass radius={size / 2} blur={0} refraction={refraction} tint="transparent" />
        {/* A darker meniscus at the edge and a caustic glint, like a drop of water. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 0 0 1px color-mix(in oklch, var(--foreground) 12%, transparent), inset 0 -6px 14px -6px color-mix(in oklch, var(--foreground) 30%, transparent), inset 0 6px 12px -6px color-mix(in oklch, var(--card) 90%, transparent)" }} />
        <span aria-hidden className="pointer-events-none absolute left-[22%] top-[12%] h-[16%] w-[34%] -rotate-[20deg] rounded-full" style={{ background: "radial-gradient(closest-side, color-mix(in oklch, var(--card) 85%, transparent), transparent)" }} />
      </motion.div>
    </div>
  );
}
