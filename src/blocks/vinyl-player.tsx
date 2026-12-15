// Vinyl player: a record sleeve with the disc tucked inside. Press play and
// the record slides out of the sleeve, the tonearm swings onto the groove and
// the disc spins up like a real platter (and spins down again on pause, rather
// than stopping dead). The play button is a real <button> with aria-pressed;
// the record art is decorative. The record slides toward the inline end, so it
// comes out leftward in RTL. With reduced motion the disc does not spin.

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";

import { cn } from "@/lib/cn";

export type VinylPlayerProps = {
  title?: string;
  artist?: string;
  playing?: boolean;
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  /** Platter speed in revolutions per minute. */
  rpm?: number;
  /** How far the record slides out of its sleeve, 0 to 100 (% of the disc). */
  slide?: number;
  /** How lively the record lands, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const SIZE = 120;

export function VinylPlayer({
  title = "Night Drive",
  artist = "Halcyon Bay",
  playing: controlled,
  defaultPlaying = false,
  onPlayingChange,
  rpm = 33,
  slide = 55,
  bounce = 35,
  className,
}: VinylPlayerProps) {
  const [inner, setInner] = useState(defaultPlaying);
  const playing = controlled ?? inner;
  const toggle = () => {
    setInner(!playing);
    onPlayingChange?.(!playing);
  };

  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  const reduce = useReducedMotion();

  // The platter eases toward its target speed: spin-up and spin-down feel mechanical.
  const angle = useMotionValue(0);
  const speed = useRef(0);
  useAnimationFrame((_, delta) => {
    if (reduce) return;
    const target = playing ? (rpm * 360) / 60000 : 0; // degrees per ms
    speed.current += (target - speed.current) * Math.min(1, delta / 420);
    if (speed.current < 0.0005 && !playing) speed.current = 0;
    if (speed.current) angle.set((angle.get() + speed.current * delta) % 360);
  });

  const out = (SIZE * slide) / 100;
  const spring = { type: "spring" as const, stiffness: 220, damping: 30 - bounce * 0.18 };

  return (
    <div ref={root} className={cn("flex w-72 flex-col items-center gap-3 rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="relative" style={{ width: SIZE + out, height: SIZE }}>
        {/* The disc, under the sleeve, slides toward the inline end. */}
        <motion.div
          aria-hidden
          className="absolute top-0"
          style={{ width: SIZE, height: SIZE, insetInlineStart: 0 }}
          initial={false}
          animate={{ x: playing ? (rtl ? -out : out) : 0 }}
          transition={spring}
        >
          <motion.svg viewBox="0 0 100 100" className="size-full drop-shadow-md" style={{ rotate: angle }}>
            <circle cx="50" cy="50" r="49" fill="var(--foreground)" />
            {[44, 40, 36, 32, 28, 24].map((r) => (
              <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="var(--background)" strokeOpacity={0.12} strokeWidth={0.6} />
            ))}
            {/* A sheen that rotates with the disc so the spin reads. */}
            <path d="M50 2 A48 48 0 0 1 84 16 L50 50 Z" fill="var(--background)" opacity={0.08} />
            <circle cx="50" cy="50" r="16" fill="var(--primary)" />
            <circle cx="50" cy="50" r="16" fill="none" stroke="var(--primary-foreground)" strokeOpacity={0.3} strokeWidth={0.5} />
            <text x="50" y="46" textAnchor="middle" fontSize="4.2" fontWeight="600" fill="var(--primary-foreground)">{artist.toUpperCase()}</text>
            <text x="50" y="58" textAnchor="middle" fontSize="3.4" fill="var(--primary-foreground)" opacity={0.75}>SIDE A · {rpm} RPM</text>
            <circle cx="50" cy="50" r="1.6" fill="var(--background)" />
          </motion.svg>
        </motion.div>

        {/* The sleeve: drawn with gradients, no images. */}
        <motion.div
          aria-hidden
          className="absolute top-0 overflow-hidden rounded-md shadow-raised"
          style={{ width: SIZE, height: SIZE, insetInlineStart: 0, background: "linear-gradient(145deg, var(--chart-4), var(--chart-1) 55%, var(--chart-2))" }}
          initial={false}
          animate={{ rotate: playing ? (rtl ? 2 : -2) : 0 }}
          transition={spring}
        >
          <div className="absolute -bottom-6 -end-6 size-24 rounded-full bg-background/20 blur-md" />
          <div className="absolute inset-x-3 bottom-3 text-start text-primary-foreground">
            <div className="text-sm font-semibold leading-tight">{title}</div>
            <div className="text-[11px] opacity-80">{artist}</div>
          </div>
        </motion.div>

        {/* Tonearm, pivoting from the top inline-end corner of the stage. */}
        <div aria-hidden className="pointer-events-none absolute -top-2 h-[96px] w-[42px]" style={{ insetInlineEnd: -8, transform: rtl ? "scaleX(-1)" : undefined }}>
          <motion.svg
            viewBox="0 0 40 90"
            className="size-full"
            style={{ transformOrigin: "70% 11%" }}
            initial={false}
            animate={{ rotate: playing && slide > 15 ? 22 : 0 }}
            transition={{ type: "spring", stiffness: 120, damping: 16, delay: playing ? 0.25 : 0 }}
          >
            <circle cx="28" cy="10" r="7" fill="var(--muted)" stroke="var(--border)" />
            <circle cx="28" cy="10" r="2.5" fill="var(--muted-foreground)" />
            <path d="M28 10 L28 62 L18 80" fill="none" stroke="var(--muted-foreground)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="12" y="78" width="10" height="7" rx="1.5" fill="var(--foreground)" transform="rotate(30 17 81)" />
          </motion.svg>
        </div>
      </div>

      <div className="flex w-full items-center gap-3">
        <div className="min-w-0 flex-1 text-start">
          <div className="truncate text-sm font-semibold">{title}</div>
          <div className="truncate text-xs text-muted-foreground">{artist}</div>
        </div>
        <motion.button
          type="button"
          aria-label={playing ? `Pause ${title}` : `Play ${title}`}
          aria-pressed={playing}
          onClick={toggle}
          whileTap={{ scale: 0.9 }}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <motion.span key={playing ? "pause" : "play"} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 26 }}>
            {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
          </motion.span>
        </motion.button>
      </div>
    </div>
  );
}
