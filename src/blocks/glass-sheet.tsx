// Glass sheet: an iOS 26 bottom sheet made of Liquid Glass, with detents.
// At its small and medium heights it floats inset from the edges with large
// rounded corners, clear enough to show what is underneath; pulled to full
// height it flows out to the edges and frosts over so its content reads well.
// Drag the grabber or header: the sheet follows your finger, rubber-bands with
// iOS resistance past the top and bottom detents, and on release projects its
// momentum (0.2 s) to pick the detent, landing on a spring that keeps the
// throw's velocity. Grab it mid-flight to catch it.
// It positions itself inside its nearest positioned ancestor (no portal, no
// fixed). The grabber is a button: Up/Down step through detents, Enter cycles,
// Escape drops to the smallest. Detent changes are announced.

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Coffee, Star } from "lucide-react";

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

// ---- Sheet -------------------------------------------------------------------

export type GlassSheetProps = {
  /** Heights the sheet rests at, as fractions of its container, smallest first. */
  detents?: number[];
  /** Index into `detents` to start at. */
  defaultDetent?: number;
  onDetentChange?: (index: number) => void;
  title?: string;
  children?: ReactNode;
  /** How lively each landing is, 0 (none) to 100. */
  bounce?: number;
  /** Backdrop blur in px. */
  blur?: number;
  /** Lensing strength of the rim in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const DETENT_NAMES = ["small", "medium", "large"];
const INSET = 8;
const CORNER = 30;

const SAMPLE = [
  { name: "Ritual Coffee Roasters", meta: "0.3 mi · Open until 6 PM", rating: 4.7 },
  { name: "Sightglass", meta: "0.6 mi · Open until 7 PM", rating: 4.6 },
  { name: "Four Barrel Coffee", meta: "0.8 mi · Open until 5 PM", rating: 4.5 },
  { name: "Saint Frank", meta: "1.1 mi · Open until 4 PM", rating: 4.8 },
  { name: "Andytown", meta: "2.4 mi · Open until 3 PM", rating: 4.7 },
];

function SampleList() {
  return (
    <ul className="divide-y divide-foreground/10">
      {SAMPLE.map((s) => (
        <li key={s.name} className="flex items-center gap-3 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning/25 text-foreground">
            <Coffee className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{s.name}</p>
            <p className="truncate text-xs text-muted-foreground">{s.meta}</p>
          </div>
          <span dir="ltr" className="flex items-center gap-0.5 text-xs font-medium">
            <Star className="size-3 fill-current text-warning" aria-hidden />
            {s.rating}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function GlassSheet({
  detents = [0.3, 0.58, 0.94],
  defaultDetent = 1,
  onDetentChange,
  title = "Coffee nearby",
  children,
  bounce = 30,
  blur = 18,
  refraction = 30,
  className,
}: GlassSheetProps) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [H, setH] = useState(0);
  const [detent, setDetent] = useState(Math.min(defaultDetent, detents.length - 1));
  const sheetH = H * detents[detents.length - 1];
  const yFor = (i: number) => sheetH - detents[i] * H;
  const y = useMotionValue(0);
  const yBottom = H ? yFor(0) : 1;
  const yMid = H && detents.length > 1 ? yFor(detents.length - 2) : 1;

  // Between the second-largest detent and the top, the sheet flows out to the edges and frosts over.
  const full = useTransform(y, (v) => (H ? Math.max(0, Math.min(1, 1 - v / (yMid || 1))) : 0));
  const inset = useTransform(full, (f) => INSET * (1 - f));
  const corner = useTransform(full, (f) => CORNER - f * 18);
  const frost = useTransform(full, (f) => `color-mix(in oklch, var(--card) ${Math.round(38 + f * 44)}%, transparent)`);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    setH(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  const settle = (i: number, velocity?: number) => {
    animate(y, yFor(i), reduce ? { type: "spring", stiffness: 600, damping: 60 } : { type: "spring", stiffness: 380, damping: Math.max(18, 36 - bounce * 0.18), ...(velocity === undefined ? {} : { velocity }) });
  };
  const goTo = (i: number, velocity?: number) => {
    const next = Math.max(0, Math.min(detents.length - 1, i));
    settle(next, velocity);
    if (next !== detent) {
      setDetent(next);
      onDetentChange?.(next);
    }
  };

  // Place without animating on first measure and on resize.
  useLayoutEffect(() => {
    if (H && !drag.current) y.set(yFor(detent));
    // Only container size matters here; detent moves animate through goTo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [H]);

  const drag = useRef<{ id: number; startY: number; y0: number; moved: boolean; samples: { y: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    y.stop(); // Catch it mid-flight.
    drag.current = { id: e.pointerId, startY: e.clientY, y0: y.get(), moved: false, samples: [{ y: y.get(), t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      // Capture only once it is a drag, so a tap still reaches the grabber button.
      if (Math.abs(e.clientY - d.startY) < 4) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const raw = d.y0 + (e.clientY - d.startY);
    const v = raw < 0 ? rubber(raw, 40) : raw > yBottom ? yBottom + rubber(raw - yBottom, 40) : raw;
    y.set(v);
    d.samples = [...d.samples.slice(-5), { y: v, t: e.timeStamp }];
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) {
      // A tap that stopped a glide: settle on the nearest detent.
      if (Math.abs(y.get() - yFor(detent)) > 1) goTo(nearestTo(y.get()));
      return;
    }
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0 && e.timeStamp - last.t < 80 ? (last.y - first.y) / dt : 0;
    goTo(nearestTo(y.get() + velocity * 0.2), velocity);
  };

  const nearestTo = (at: number) => {
    let best = 0;
    detents.forEach((_, i) => {
      if (Math.abs(yFor(i) - at) < Math.abs(yFor(best) - at)) best = i;
    });
    return best;
  };

  const onHandleKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowUp") goTo(detent + 1);
    else if (e.key === "ArrowDown") goTo(detent - 1);
    else if (e.key === "Escape") goTo(0);
    else return;
    e.preventDefault();
  };

  const name = DETENT_NAMES[detents.length === 3 ? detent : Math.min(2, Math.round((detent / Math.max(1, detents.length - 1)) * 2))];
  const atTop = detent === detents.length - 1;

  return (
    <div ref={root} className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <motion.section
        aria-labelledby={titleId}
        className="pointer-events-auto absolute bottom-0 flex flex-col overflow-hidden text-foreground shadow-raised"
        style={{ height: sheetH, y, left: inset, right: inset, bottom: inset, borderTopLeftRadius: corner, borderTopRightRadius: corner, borderBottomLeftRadius: CORNER, borderBottomRightRadius: CORNER, visibility: H ? "visible" : "hidden" }}
      >
        <LiquidGlass radius={CORNER} blur={blur} refraction={refraction} tint="transparent" />
        <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: frost, borderTopLeftRadius: corner, borderTopRightRadius: corner, borderBottomLeftRadius: CORNER, borderBottomRightRadius: CORNER }} />
        <div
          className="relative shrink-0 cursor-grab touch-none select-none px-5 pb-2 active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <button
            type="button"
            aria-label={`Resize sheet, now ${name}`}
            onKeyDown={onHandleKey}
            onClick={() => goTo((detent + 1) % detents.length)}
            className="mx-auto -mb-1.5 flex h-10 w-16 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="h-1.5 w-9 rounded-full bg-foreground/30" />
          </button>
          <h2 id={titleId} className="text-base font-semibold">{title}</h2>
        </div>
        <div className={cn("relative min-h-0 flex-1 px-5 pb-4", atTop ? "overflow-y-auto" : "overflow-hidden")}>
          {children ?? <SampleList />}
        </div>
        <p className="sr-only" aria-live="polite">Sheet {name}</p>
      </motion.section>
    </div>
  );
}
