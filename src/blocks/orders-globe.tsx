// Orders globe: a dotted world map on a turning globe, with live orders
// flying in as glowing arcs from customers' cities to your warehouse. Each
// arc draws itself, lands with a ring ping at the hub, and bumps the order
// counter. Drag to spin the globe (flick it and it coasts, then returns to
// its idle spin); Left/Right turn it and Up/Down tilt it from the keyboard.
// Arcs behind the globe are hidden by the planet. The counter is plain text,
// not a live region, so a busy globe does not flood a screen reader. Colours are read from the theme's
// CSS variables; the canvas follows its box at the screen's pixel density,
// pauses off screen, and with reduced motion shows a still frame of recent
// routes (drags and keys still turn it). The globe does not mirror in RTL.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Package } from "lucide-react";

import { cn } from "@/lib/cn";

export type OrdersGlobeCity = { name: string; lat: number; lon: number };

export type OrdersGlobeProps = {
  /** Where orders fly to. */
  hub?: OrdersGlobeCity;
  /** Where orders come from. */
  cities?: OrdersGlobeCity[];
  /** Diameter in px. */
  size?: number;
  /** How often orders arrive, 0 (rarely) to 100 (constantly). */
  rate?: number;
  /** How high the arcs rise above the surface, 0–100. */
  arcHeight?: number;
  /** Idle spin, 0 to 100. */
  spin?: number;
  /** Order count shown in the badge before any new orders. */
  startCount?: number;
  onOrder?: (from: OrdersGlobeCity) => void;
  label?: string;
  className?: string;
};

const DEFAULT_HUB: OrdersGlobeCity = { name: "Rotterdam", lat: 51.9, lon: 4.5 };
const DEFAULT_CITIES: OrdersGlobeCity[] = [
  { name: "New York", lat: 40.7, lon: -74 },
  { name: "São Paulo", lat: -23.5, lon: -46.6 },
  { name: "Lagos", lat: 6.5, lon: 3.4 },
  { name: "Dubai", lat: 25.2, lon: 55.3 },
  { name: "Mumbai", lat: 19, lon: 72.8 },
  { name: "Singapore", lat: 1.3, lon: 103.8 },
  { name: "Tokyo", lat: 35.7, lon: 139.7 },
  { name: "Sydney", lat: -33.9, lon: 151.2 },
  { name: "Toronto", lat: 43.7, lon: -79.4 },
  { name: "Cape Town", lat: -33.9, lon: 18.4 },
  { name: "Mexico City", lat: 19.4, lon: -99.1 },
  { name: "Stockholm", lat: 59.3, lon: 18.1 },
];

// Very rough continents as ellipses in degrees: [lat, lon, half-height, half-width].
const LAND: [number, number, number, number][] = [
  [50, -100, 16, 28], [34, -96, 11, 18], [63, -125, 9, 30], [19, -98, 7, 9], [72, -42, 8, 14],
  [-8, -60, 14, 15], [-28, -62, 12, 9], [-44, -69, 8, 4],
  [49, 10, 9, 17], [61, 22, 8, 13], [54, -3, 4, 3],
  [9, 20, 13, 22], [-14, 26, 13, 12], [22, 12, 9, 22], [24, 45, 7, 8],
  [56, 92, 14, 46], [35, 102, 12, 28], [22, 78, 8, 8], [14, 104, 7, 7], [36, 138, 5, 3], [-3, 115, 4, 15],
  [-25, 134, 9, 15],
];

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const MAX_PITCH = 0.7;
const ARC_MS = 1500;
const FADE_MS = 700;

type Vec = [number, number, number];
const toVec = (lat: number, lon: number): Vec => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

function landDots(): Float32Array {
  const out: number[] = [];
  for (let lat = -58; lat <= 80; lat += 3.2) {
    const step = 3.2 / Math.max(0.25, Math.cos(lat * RAD));
    for (let lon = -180; lon < 180; lon += step) {
      const inside = LAND.some(([la, lo, h, w]) => ((lat - la) / h) ** 2 + ((lon - lo) / w) ** 2 <= 1);
      if (inside) out.push(...toVec(lat, lon));
    }
  }
  return new Float32Array(out);
}

/** A point along the great circle from a to b, lifted off the surface in the middle. */
function arcPoint(a: Vec, b: Vec, t: number, lift: number): Vec {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const w = Math.acos(dot);
  const s = Math.sin(w) || 1;
  const ka = Math.sin((1 - t) * w) / s;
  const kb = Math.sin(t * w) / s;
  const r = 1 + lift * (0.12 + w * 0.16) * Math.sin(Math.PI * t);
  return [(a[0] * ka + b[0] * kb) * r, (a[1] * ka + b[1] * kb) * r, (a[2] * ka + b[2] * kb) * r];
}

type Palette = { land: string; back: string; arc: string; hub: string };
function readPalette(el: Element): Palette {
  const s = getComputedStyle(el);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return { land: v("--primary"), back: v("--muted-foreground"), arc: v("--chart-2"), hub: v("--chart-3") };
}

type Flight = { from: Vec; born: number };

export function OrdersGlobe({
  hub = DEFAULT_HUB,
  cities = DEFAULT_CITIES,
  size = 220,
  rate = 55,
  arcHeight = 50,
  spin = 25,
  startCount = 2481,
  onOrder,
  label = "Live orders globe",
  className,
}: OrdersGlobeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(startCount);
  const [lastCity, setLastCity] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const live = useRef({
    yaw: hub.lon * RAD + 0.35,
    pitch: -0.35,
    vel: 0,
    auto: 0,
    every: 1000,
    lift: 0.5,
    hub: toVec(hub.lat, hub.lon),
    cities,
    onOrder,
    drag: null as null | { id: number; x: number; y: number; t: number; vx: number },
    draw: () => {},
  });
  const L = live.current;
  L.auto = (spin / 100) * 0.0008;
  L.every = 2600 - (rate / 100) * 2250;
  L.lift = arcHeight / 100;
  L.hub = toVec(hub.lat, hub.lon);
  L.cities = cities;
  L.onOrder = onOrder;

  useEffect(() => {
    live.current.draw();
  }, [arcHeight, hub.lat, hub.lon]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots = landDots();
    let palette = readPalette(el);
    let px = 0;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let now = 0;
    let sinceSpawn = 0;
    let next = 0;
    let flights: Flight[] = [];
    // Reduced motion: a few finished routes so the still frame tells the story.
    if (reduce) flights = live.current.cities.slice(0, 5).map((c) => ({ from: toVec(c.lat, c.lon), born: -ARC_MS }));

    const draw = () => {
      const s = live.current;
      const c = px / 2;
      const R = px * 0.42;
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
      const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      const project = (v: Vec) => {
        const x1 = v[0] * cy - v[2] * sy;
        const z1 = v[0] * sy + v[2] * cy;
        const y2 = v[1] * cp - z1 * sp;
        const z2 = v[1] * sp + z1 * cp;
        // Hidden when it is behind the planet's disc.
        const hidden = z2 < 0 && x1 * x1 + y2 * y2 < 1;
        return { X: c + x1 * R, Y: c - y2 * R, z: z2, hidden };
      };
      ctx.clearRect(0, 0, px, px);

      // Ocean: a soft filled disc with a rim.
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = palette.land;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = palette.land;
      ctx.lineWidth = 1;
      ctx.stroke();

      for (let i = 0; i < dots.length; i += 3) {
        const p = project([dots[i], dots[i + 1], dots[i + 2]]);
        if (p.z < 0) {
          ctx.globalAlpha = 0.1;
          ctx.fillStyle = palette.back;
          ctx.fillRect(p.X - 0.6, p.Y - 0.6, 1.2, 1.2);
        } else {
          ctx.globalAlpha = 0.3 + p.z * 0.6;
          ctx.fillStyle = palette.land;
          ctx.beginPath();
          ctx.arc(p.X, p.Y, 0.7 + p.z * 0.8, 0, TAU);
          ctx.fill();
        }
      }

      // Arcs: the trail grows from the city, then the whole arc fades after landing.
      ctx.lineCap = "round";
      for (const f of flights) {
        const age = now - f.born;
        const head = Math.min(1, age / ARC_MS);
        const fade = reduce ? 0.7 : age < ARC_MS ? 1 : Math.max(0, 1 - (age - ARC_MS) / FADE_MS);
        const tail = reduce ? 0 : Math.max(0, head - 0.55);
        const STEPS = 36;
        ctx.strokeStyle = palette.arc;
        ctx.lineWidth = 1.6;
        let prev: ReturnType<typeof project> | null = null;
        for (let k = 0; k <= STEPS; k++) {
          const t = tail + ((head - tail) * k) / STEPS;
          const p = project(arcPoint(f.from, s.hub, t, s.lift));
          if (prev && !p.hidden && !prev.hidden) {
            ctx.globalAlpha = fade * (0.25 + 0.75 * (k / STEPS));
            ctx.beginPath();
            ctx.moveTo(prev.X, prev.Y);
            ctx.lineTo(p.X, p.Y);
            ctx.stroke();
          }
          prev = p;
        }
        const origin = project(f.from);
        if (!origin.hidden) {
          ctx.globalAlpha = fade * 0.9;
          ctx.fillStyle = palette.arc;
          ctx.beginPath();
          ctx.arc(origin.X, origin.Y, 2, 0, TAU);
          ctx.fill();
        }
        if (!reduce && head < 1 && prev && !prev.hidden) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = palette.arc;
          ctx.beginPath();
          ctx.arc(prev.X, prev.Y, 2.6, 0, TAU);
          ctx.fill();
        }
        // Landing ping at the hub.
        if (!reduce && age > ARC_MS) {
          const k = (age - ARC_MS) / FADE_MS;
          const h = project(s.hub);
          if (!h.hidden && k < 1) {
            ctx.globalAlpha = 1 - k;
            ctx.strokeStyle = palette.hub;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(h.X, h.Y, 3 + k * 14, 0, TAU);
            ctx.stroke();
          }
        }
      }
      const h = project(s.hub);
      if (!h.hidden) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.hub;
        ctx.beginPath();
        ctx.arc(h.X, h.Y, 3.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (t: number) => {
      const dt = Math.min(48, t - last);
      last = t;
      now += dt;
      const s = live.current;
      if (!s.drag) {
        s.yaw += s.vel * dt;
        s.vel += (s.auto - s.vel) * (1 - Math.exp(-dt * 0.0022));
      }
      sinceSpawn += dt;
      if (sinceSpawn >= s.every && s.cities.length) {
        sinceSpawn = 0;
        const city = s.cities[next % s.cities.length];
        next += 5; // hop around the list so consecutive orders come from far apart
        if (next % s.cities.length === 0) next += 1;
        flights.push({ from: toVec(city.lat, city.lon), born: now });
        const landing = city;
        window.setTimeout(() => {
          if (!alive) return;
          setCount((n) => n + 1);
          setLastCity(landing.name);
          live.current.onOrder?.(landing);
        }, ARC_MS);
      }
      flights = flights.filter((f) => now - f.born < ARC_MS + FADE_MS);
      draw();
      raf = requestAnimationFrame(frame);
    };
    let alive = true;
    const start = () => {
      if (raf || !visible || reduce) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = el.clientWidth;
      el.width = Math.round(w * dpr);
      el.height = Math.round(w * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      px = w;
      draw();
    };

    live.current.draw = draw;
    live.current.vel = live.current.auto;
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(el);
    const mo = new MutationObserver(() => {
      palette = readPalette(el);
      draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    resize();
    start();
    return () => {
      alive = false;
      stop();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      live.current.draw = () => {};
    };
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    L.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0 };
    L.vel = 0;
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = L.drag;
    if (!d || d.id !== e.pointerId) return;
    const k = 2.4 / size;
    const dx = e.clientX - d.x;
    L.yaw -= dx * k;
    L.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, L.pitch + (e.clientY - d.y) * k));
    d.vx = d.vx * 0.5 + ((-dx * k) / Math.max(1, e.timeStamp - d.t)) * 0.5;
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = e.timeStamp;
    L.draw();
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = L.drag;
    if (!d || d.id !== e.pointerId) return;
    L.vel = e.timeStamp - d.t < 80 ? Math.max(-0.02, Math.min(0.02, d.vx)) : 0;
    L.drag = null;
    setTick((n) => n + 1);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const turn: Record<string, [number, number]> = { ArrowLeft: [0.26, 0], ArrowRight: [-0.26, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14] };
    const step = turn[e.key];
    if (!step) return;
    e.preventDefault();
    L.yaw += step[0];
    L.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, L.pitch + step[1]));
    L.draw();
    setTick((n) => n + 1);
  };
  const facing = Math.round(((((L.yaw * 180) / Math.PI) % 360) + 540) % 360 - 180);

  return (
    <div className={cn("relative inline-flex flex-col items-center", className)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={facing}
        aria-valuetext={`Facing longitude ${facing}°. Arrow keys turn and tilt the globe`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        style={{ width: size, height: size }}
        className="relative shrink-0 cursor-grab touch-none select-none rounded-full outline-none active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <canvas ref={canvas} className="size-full" aria-hidden />
      </div>
      <div
        className="-mt-5 flex items-center gap-2 rounded-full border bg-card/90 py-1.5 ps-2 pe-3 text-xs shadow-raised backdrop-blur"
      >
        <span className="flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Package className="size-3" aria-hidden />
        </span>
        <span dir="ltr" className="font-semibold tabular-nums">{count.toLocaleString("en-US")}</span>
        <span className="text-muted-foreground">orders{lastCity ? ` · latest from ${lastCity}` : " today"}</span>
      </div>
    </div>
  );
}
