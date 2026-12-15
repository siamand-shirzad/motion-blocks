// Route covered: a delivery route drawn on a small map. Drag the van along
// the road (or anywhere near it: the van follows the closest point on the
// route) and the stretch behind it fills in, the stops it has passed tick
// off, and the distance and ETA update. Let go near a stop and it settles
// onto it with a spring. The van is a real slider: Left/Right (or Up/Down)
// move it 1%, Page Up/Down 10%, Home/End jump to the ends, and its value
// text reads out the distance covered. A map does not mirror, so the route
// stays left-to-right in RTL; the readout text follows the page direction.

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useSpring, useTransform } from "motion/react";
import { Check, Truck } from "lucide-react";

import { cn } from "@/lib/cn";

export type RouteStop = { name: string; at: number };

export type RouteCoveredProps = {
  /** 0–1, controlled. */
  progress?: number;
  defaultProgress?: number;
  onProgressChange?: (progress: number) => void;
  /** Route length in km. */
  totalKm?: number;
  /** Average speed used for the ETA, km/h. */
  speedKmh?: number;
  /** Stops along the route; `at` is 0–1 along it. */
  stops?: RouteStop[];
  /** Settle onto a nearby stop when released. */
  snap?: boolean;
  /** Road thickness in px (in the 320-wide map). */
  lineWidth?: number;
  /** Spring liveliness, 0–100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const VIEW_W = 320;
const VIEW_H = 170;
const ROUTE = "M 22 138 C 60 140, 64 92, 104 92 S 140 128, 170 104 S 196 40, 236 44 S 290 92, 298 40";
const SAMPLES = 240;
const SNAP_RANGE = 0.06;

const DEFAULT_STOPS: RouteStop[] = [
  { name: "Depot", at: 0 },
  { name: "Hart & Co.", at: 0.28 },
  { name: "Elm Street Café", at: 0.56 },
  { name: "Riverside Clinic", at: 0.8 },
  { name: "North Yard", at: 1 },
];

export function RouteCovered({
  progress: controlled,
  defaultProgress = 0.42,
  onProgressChange,
  totalKm = 28.4,
  speedKmh = 32,
  stops = DEFAULT_STOPS,
  snap = true,
  lineWidth = 5,
  bounce = 35,
  label = "Delivery progress",
  className,
}: RouteCoveredProps) {
  const [inner, setInner] = useState(defaultProgress);
  const progress = controlled ?? inner;
  const set = (p: number) => {
    const next = Math.max(0, Math.min(1, p));
    setInner(next);
    onProgressChange?.(next);
  };

  // Points along the road, measured once from the real SVG path.
  const pathRef = useRef<SVGPathElement>(null);
  const [samples, setSamples] = useState<{ x: number; y: number }[]>([]);
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const len = path.getTotalLength();
    setSamples(Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const p = path.getPointAtLength((i / SAMPLES) * len);
      return { x: p.x, y: p.y };
    }));
  }, []);
  const samplesRef = useRef(samples);
  samplesRef.current = samples;

  const dragging = useRef<number | null>(null);
  const spring = useSpring(progress, { stiffness: 260, damping: 30 - bounce * 0.18 });
  useEffect(() => {
    // While dragging, follow the finger closely; otherwise spring.
    if (dragging.current !== null) spring.jump(progress);
    else spring.set(progress);
  }, [progress, spring]);
  const left = useTransform(spring, (p) => {
    const s = samplesRef.current;
    const pt = s.length ? s[Math.round(Math.max(0, Math.min(1, p)) * SAMPLES)] : { x: 22, y: 138 };
    return `${(pt.x / VIEW_W) * 100}%`;
  });
  const top = useTransform(spring, (p) => {
    const s = samplesRef.current;
    const pt = s.length ? s[Math.round(Math.max(0, Math.min(1, p)) * SAMPLES)] : { x: 22, y: 138 };
    return `${(pt.y / VIEW_H) * 100}%`;
  });

  const nearest = (clientX: number, clientY: number, svg: SVGSVGElement) => {
    const box = svg.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * VIEW_W;
    const y = ((clientY - box.top) / box.height) * VIEW_H;
    let best = 0;
    let bestD = Infinity;
    samples.forEach((s, i) => {
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best / SAMPLES;
  };
  const svgRef = useRef<SVGSVGElement>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || !svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = e.pointerId;
    set(nearest(e.clientX, e.clientY, svgRef.current));
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current !== e.pointerId || !svgRef.current) return;
    set(nearest(e.clientX, e.clientY, svgRef.current));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current !== e.pointerId) return;
    dragging.current = null;
    if (!snap) return;
    const close = stops.reduce<RouteStop | null>((b, s) => (Math.abs(s.at - progress) < SNAP_RANGE && (!b || Math.abs(s.at - progress) < Math.abs(b.at - progress)) ? s : b), null);
    if (close) set(close.at);
  };

  const covered = progress * totalKm;
  const minutes = Math.round(((totalKm - covered) / speedKmh) * 60);
  const nextStop = stops.find((s) => s.at > progress + 0.001);
  const stopPoints = useMemo(() => stops.map((s) => ({ ...s, pt: samples.length ? samples[Math.round(s.at * SAMPLES)] : null })), [stops, samples]);

  return (
    <div className={cn("w-80 max-w-full overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <div
        dir="ltr"
        className="relative cursor-pointer touch-none select-none bg-muted/40"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <svg ref={svgRef} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="block h-auto w-full" aria-hidden>
          {/* A hint of streets for context. */}
          <g stroke="var(--border)" strokeWidth="6" fill="none" strokeLinecap="round">
            <path d="M0 70 L320 58" />
            <path d="M140 0 L128 170" />
            <path d="M0 150 L320 130" opacity="0.6" />
            <path d="M260 0 L270 170" opacity="0.6" />
          </g>
          <path ref={pathRef} d={ROUTE} fill="none" stroke="var(--muted-foreground)" strokeOpacity="0.28" strokeWidth={lineWidth} strokeLinecap="round" strokeDasharray={`0.1 ${lineWidth * 2}`} />
          <motion.path d={ROUTE} fill="none" stroke="var(--primary)" strokeWidth={lineWidth} strokeLinecap="round" style={{ pathLength: spring }} />
          {stopPoints.map((s) =>
            s.pt ? (
              <g key={s.name}>
                <circle cx={s.pt.x} cy={s.pt.y} r={lineWidth + 2} fill={s.at <= progress + 0.001 ? "var(--primary)" : "var(--card)"} stroke="var(--primary)" strokeWidth="2" style={{ transition: "fill 200ms" }} />
              </g>
            ) : null,
          )}
        </svg>
        {samples.length > 0 && (
          <motion.div style={{ left, top }} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2">
            <span
              role="slider"
              tabIndex={0}
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-valuetext={`${covered.toFixed(1)} of ${totalKm} km covered${nextStop ? `, next stop ${nextStop.name}` : ", arrived"}`}
              onKeyDown={(e) => {
                const k: Record<string, number> = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.1, PageDown: -0.1 };
                if (e.key in k) {
                  e.preventDefault();
                  set(progress + k[e.key]);
                } else if (e.key === "Home") set(0);
                else if (e.key === "End") set(1);
              }}
              className="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised outline-none ring-4 ring-card transition-transform active:scale-95 focus-visible:ring-ring/50"
            >
              <Truck className="size-4" aria-hidden />
            </span>
          </motion.div>
        )}
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            <span dir="ltr" className="tabular-nums">{covered.toFixed(1)}</span>
            <span className="font-normal text-muted-foreground"> / <span dir="ltr">{totalKm}</span> km</span>
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {nextStop ? (
              <>Next: {nextStop.name} · <span dir="ltr" className="tabular-nums">{minutes}</span> min left</>
            ) : (
              "All stops delivered"
            )}
          </p>
        </div>
        <span
          className={cn(
            "flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors",
            nextStop ? "bg-accent text-accent-foreground" : "bg-success/15 text-success",
          )}
        >
          {!nextStop && <Check className="size-3.5" aria-hidden />}
          <span dir="ltr" className="tabular-nums">{stops.filter((s) => s.at <= progress + 0.001).length}/{stops.length}</span> stops
        </span>
      </div>
    </div>
  );
}
