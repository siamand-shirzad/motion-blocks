// Control Center: iOS 26 Control Center in Liquid Glass. Small controls
// toggle on tap with a press squeeze; the brightness and volume pills are
// sliders you drag. Tap the connectivity or Now Playing module and it grows
// out of its own spot into a full panel (a shared-element morph: the same
// glass surface stretches, its corners easing on the way) while the other
// modules recede and blur; close it and it shrinks back home. Modules are
// real buttons with aria-expanded, the expanded panel is a role="dialog"
// that takes focus and closes on Escape or a tap outside, returning focus to
// its module. Sliders are role="slider" with arrow keys. The glass picks up
// an SVG refraction lens on Chromium.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Airplay, Bluetooth, Flashlight, Moon, Pause, Plane, Play, Radio, SkipBack, SkipForward, SunMedium, Timer, Volume2, Wifi } from "lucide-react";

import { cn } from "@/lib/cn";

export type ControlCenterProps = {
  /** Spring stiffness for the morph, 200–600. */
  stiffness?: number;
  /** Overshoot as a module grows, 0 (none) to 100. */
  bounce?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  /** How much a pressed control squeezes, 0 to 15 (%). */
  squeeze?: number;
  className?: string;
};

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(16px) saturate(190%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves={2} seed={21} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

const GLASS = "[--rim:color-mix(in_oklab,var(--card)_80%,transparent)] dark:[--rim:color-mix(in_oklab,var(--foreground)_24%,transparent)] bg-[color-mix(in_oklab,var(--card)_28%,transparent)] text-primary-foreground";
const RIM = "pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(160deg,color-mix(in_oklab,var(--rim)_35%,transparent),transparent_45%)] shadow-[inset_0_1px_0_var(--rim),inset_0_0_0_1px_color-mix(in_oklab,var(--rim)_35%,transparent)]";

function Toggle({ on, onClick, label, icon, tone = "bg-primary", squeeze, size = "size-11" }: { on: boolean; onClick: () => void; label: string; icon: ReactNode; tone?: string; squeeze: number; size?: string }) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      whileTap={{ scale: 1 - squeeze / 100 }}
      transition={{ type: "spring", stiffness: 600, damping: 22 }}
      className={cn(size, "relative flex items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? `${tone} text-primary-foreground` : "bg-[color-mix(in_oklab,var(--foreground)_28%,transparent)]")}
    >
      {icon}
    </motion.button>
  );
}

function PillSlider({ value, onChange, label, icon }: { value: number; onChange: (v: number) => void; label: string; icon: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; from: number } | null>(null);
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { y: e.clientY, from: value };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || !ref.current) return;
    const h = ref.current.clientHeight;
    onChange(Math.max(0, Math.min(1, drag.current.from - (e.clientY - drag.current.y) / h)));
  };
  return (
    <motion.div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        const k: Record<string, number> = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 };
        if (e.key in k) {
          e.preventDefault();
          onChange(Math.max(0, Math.min(1, value + k[e.key])));
        }
      }}
      whileTap={{ scaleX: 1.06 }}
      className="relative h-full w-full touch-none overflow-hidden rounded-[1.4rem] bg-[color-mix(in_oklab,var(--foreground)_28%,transparent)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <motion.span className="absolute inset-x-0 bottom-0 bg-card" animate={{ height: `${value * 100}%` }} transition={{ type: "spring", stiffness: 700, damping: 45 }} />
      <span className="absolute inset-x-0 bottom-2.5 flex justify-center text-muted-foreground">{icon}</span>
    </motion.div>
  );
}

export function ControlCenter({ stiffness = 380, bounce = 30, refraction = 16, squeeze = 8, className }: ControlCenterProps) {
  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const [open, setOpen] = useState<"connect" | "music" | null>(null);
  const [toggles, setToggles] = useState({ plane: false, wifi: true, bt: true, cell: true, torch: false, focus: false, hotspot: false, airdrop: true });
  const [playing, setPlaying] = useState(true);
  const [bright, setBright] = useState(0.7);
  const [volume, setVolume] = useState(0.45);
  const [progress, setProgress] = useState(0.38);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const flip = (k: keyof typeof toggles) => setToggles((t) => ({ ...t, [k]: !t[k] }));

  const morph = reduce ? { type: "spring" as const, stiffness: 500, damping: 55 } : { type: "spring" as const, stiffness, damping: Math.max(16, 36 - bounce * 0.2) };

  useEffect(() => {
    if (open) requestAnimationFrame(() => panel.current?.focus());
  }, [open]);
  useEffect(() => {
    if (!playing || !open) return;
    const t = window.setInterval(() => setProgress((p) => (p + 0.004) % 1), 250);
    return () => window.clearInterval(t);
  }, [playing, open]);

  const expand = (which: "connect" | "music") => () => setOpen(which);
  const close = () => {
    const was = open;
    setOpen(null);
    // The module remounts in its slot; give it focus back once it is there.
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-cc="${was}"]`)?.focus());
  };

  const tile = cn(GLASS, "relative overflow-hidden");
  const connectToggles = (
    <>
      <Toggle on={toggles.plane} onClick={() => flip("plane")} label="Airplane Mode" icon={<Plane className="size-5" />} tone="bg-warning" squeeze={squeeze} />
      <Toggle on={toggles.cell} onClick={() => flip("cell")} label="Cellular Data" icon={<Radio className="size-5" />} tone="bg-success" squeeze={squeeze} />
      <Toggle on={toggles.wifi} onClick={() => flip("wifi")} label="Wi-Fi" icon={<Wifi className="size-5" />} squeeze={squeeze} />
      <Toggle on={toggles.bt} onClick={() => flip("bt")} label="Bluetooth" icon={<Bluetooth className="size-5" />} squeeze={squeeze} />
    </>
  );
  const artwork = <span aria-hidden className="block size-full rounded-[inherit] bg-[linear-gradient(135deg,var(--chart-4),var(--chart-1)_60%,var(--chart-2))]" />;

  return (
    <div
      ref={root}
      className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_20%_10%,var(--chart-5),transparent_45%),radial-gradient(circle_at_90%_50%,var(--chart-1),transparent_50%),radial-gradient(circle_at_30%_90%,var(--chart-2),transparent_50%),var(--primary)] p-3 shadow-raised", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          close();
        }
      }}
    >
      {glass.svg}
      <LayoutGroup>
        <motion.div
          className="grid h-full grid-cols-4 grid-rows-4 gap-2"
          animate={{ opacity: open ? 0.45 : 1, filter: open ? "blur(4px)" : "blur(0px)" }}
          transition={morph}
          inert={open !== null}
        >
          {/* Connectivity module (an empty slot holds its place while it is expanded). */}
          {open === "connect" ? (
            <div className="col-span-2 row-span-2" />
          ) : (
          <motion.div layoutId="cc-connect" style={{ ...glass.style, borderRadius: 26 }} transition={morph} className={cn(tile, "col-span-2 row-span-2")}>
            <span aria-hidden className={RIM} />
            {/* The glass itself expands the module (as on iOS); the toggles sit above it. */}
            <button type="button" data-cc="connect" aria-label="Expand connectivity" aria-expanded={false} onClick={expand("connect")} className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50" />
            <motion.div layout="position" className="pointer-events-none relative grid size-full grid-cols-2 place-items-center p-2 [&>*]:pointer-events-auto">
              {connectToggles}
            </motion.div>
          </motion.div>
          )}

          {/* Now Playing module. */}
          {open === "music" ? (
            <div className="col-span-2 row-span-2" />
          ) : (
          <motion.button
            type="button"
            layoutId="cc-music"
            data-cc="music"
            aria-label={`Now Playing: Midnight City. Expand`}
            aria-expanded={false}
            onClick={expand("music")}
            whileTap={{ scale: 1 - squeeze / 200 }}
            style={{ ...glass.style, borderRadius: 26 }}
            transition={morph}
            className={cn(tile, "col-span-2 row-span-2 flex flex-col justify-between p-3 text-start focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
          >
            <span aria-hidden className={RIM} />
            <motion.span layout="position" className="flex items-center gap-2">
              <span className="size-9 shrink-0 overflow-hidden rounded-lg">{artwork}</span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold">Midnight City</span>
                <span className="block truncate text-[11px] opacity-75">M83</span>
              </span>
            </motion.span>
            <motion.span layout="position" className="flex items-center justify-around">
              <SkipBack className="size-4 fill-current" />
              {playing ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}
              <SkipForward className="size-4 fill-current" />
            </motion.span>
          </motion.button>
          )}

          {/* Focus, sliders and small toggles. */}
          <motion.button
            type="button"
            aria-pressed={toggles.focus}
            onClick={() => flip("focus")}
            whileTap={{ scale: 1 - squeeze / 100 }}
            style={glass.style}
            className={cn(tile, "col-span-2 flex items-center gap-2 rounded-[1.4rem] px-3 text-start focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
          >
            <span aria-hidden className={RIM} />
            <span className={cn("flex size-8 items-center justify-center rounded-full transition-colors", toggles.focus ? "bg-chart-1" : "bg-[color-mix(in_oklab,var(--foreground)_28%,transparent)]")}>
              <Moon className="size-4" />
            </span>
            <span className="text-xs font-semibold">{toggles.focus ? "Do Not Disturb" : "Focus"}</span>
          </motion.button>
          <div className="row-span-2 rounded-[1.4rem]" style={glass.style}>
            <PillSlider value={bright} onChange={setBright} label="Brightness" icon={<SunMedium className="size-5" />} />
          </div>
          <div className="row-span-2 rounded-[1.4rem]" style={glass.style}>
            <PillSlider value={volume} onChange={setVolume} label="Volume" icon={<Volume2 className="size-5" />} />
          </div>
          <div className="col-span-2 grid grid-cols-2 place-items-center">
            <Toggle on={toggles.torch} onClick={() => flip("torch")} label="Flashlight" icon={<Flashlight className="size-5" />} tone="bg-card text-foreground" squeeze={squeeze} size="size-12" />
            <Toggle on={false} onClick={() => undefined} label="Timer" icon={<Timer className="size-5" />} squeeze={squeeze} size="size-12" />
          </div>
        </motion.div>

        <AnimatePresence>
          {open && <motion.div key="scrim" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} aria-hidden />}
          {open === "connect" && (
            <motion.div
              key="connect"
              ref={panel}
              layoutId="cc-connect"
              role="dialog"
              aria-label="Connectivity"
              tabIndex={-1}
              style={{ ...glass.style, borderRadius: 30 }}
              transition={morph}
              className={cn(tile, "absolute inset-x-4 top-10 p-4 outline-none")}
            >
              <span aria-hidden className={RIM} />
              <motion.div layout="position" className="grid grid-cols-4 place-items-center gap-2">
                {connectToggles}
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.08 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }} className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                {(
                  [
                    ["airdrop", "AirDrop", "Contacts Only"],
                    ["hotspot", "Personal Hotspot", "Not Discoverable"],
                  ] as const
                ).map(([k, name, note]) => (
                  <button key={k} type="button" aria-pressed={toggles[k]} onClick={() => flip(k)} className="flex min-h-11 flex-col items-start rounded-2xl bg-[color-mix(in_oklab,var(--foreground)_18%,transparent)] px-3 py-2 text-start focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    <span className="font-semibold">{name}</span>
                    <span className="opacity-75">{toggles[k] ? note : "Off"}</span>
                  </button>
                ))}
              </motion.div>
            </motion.div>
          )}
          {open === "music" && (
            <motion.div
              key="music"
              ref={panel}
              layoutId="cc-music"
              role="dialog"
              aria-label="Now Playing"
              tabIndex={-1}
              style={{ ...glass.style, borderRadius: 30 }}
              transition={morph}
              className={cn(tile, "absolute inset-x-4 top-8 flex flex-col gap-3 p-4 outline-none")}
            >
              <span aria-hidden className={RIM} />
              <motion.div layout="position" className="flex items-center gap-3">
                <span className="size-14 shrink-0 overflow-hidden rounded-xl shadow-raised">{artwork}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">Midnight City</span>
                  <span className="block truncate text-xs opacity-75">M83 · Hurry Up, We're Dreaming</span>
                </span>
                <Airplay className="size-5 shrink-0 opacity-80" />
              </motion.div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.08 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
                <div dir="ltr" role="progressbar" aria-label="Playback position" aria-valuenow={Math.round(progress * 100)} className="h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_25%,transparent)]">
                  <div className="h-full rounded-full bg-card" style={{ width: `${progress * 100}%` }} />
                </div>
                <div dir="ltr" className="mt-1 flex justify-between text-[10px] tabular-nums opacity-75">
                  <span>{`${Math.floor((progress * 243) / 60)}:${String(Math.floor((progress * 243) % 60)).padStart(2, "0")}`}</span>
                  <span>4:03</span>
                </div>
                <div dir="ltr" className="mt-2 flex items-center justify-around">
                  <button type="button" aria-label="Previous track" onClick={() => setProgress(0)} className="flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    <SkipBack className="size-5 fill-current" />
                  </button>
                  <motion.button type="button" aria-label={playing ? "Pause" : "Play"} whileTap={{ scale: 0.85 }} onClick={() => setPlaying((p) => !p)} className="flex size-12 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    {playing ? <Pause className="size-7 fill-current" /> : <Play className="size-7 fill-current" />}
                  </motion.button>
                  <button type="button" aria-label="Next track" onClick={() => setProgress(0)} className="flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    <SkipForward className="size-5 fill-current" />
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </LayoutGroup>
    </div>
  );
}
