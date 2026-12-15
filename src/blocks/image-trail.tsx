// Image trail: move the pointer across the board and a trail of little
// photographs drops behind it, each one popping in with a twist and sinking
// away a moment later. The "photos" are drawn with theme gradients and an
// icon, so nothing loads from the network. New images spawn once the pointer
// has travelled `spacing` px, which keeps the trail even at any speed. The
// board is decorative (role="img" with a label); reduced motion keeps the
// images but drops the twist and travel.

import { useEffect, useRef, useState, type ComponentType } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bird, Flower2, Leaf, Moon, Mountain, MountainSnow, Snowflake, Sun, Sunrise, Tent, TreePalm, Trees } from "lucide-react";

import { cn } from "@/lib/cn";

export type ImageTrailProps = {
  /** Pointer travel between two images, in px. */
  spacing?: number;
  /** How long each image stays, in ms. */
  lifetime?: number;
  /** Image width in px. */
  size?: number;
  /** Maximum tilt of each image, in degrees. */
  tilt?: number;
  /** Shown until the first move. */
  hint?: string;
  className?: string;
};

type Shot = { id: number; x: number; y: number; rot: number; art: number };

const ART: { icon: ComponentType<{ className?: string }>; from: number; to: number; caption: string }[] = [
  { icon: Mountain, from: 1, to: 2, caption: "Dolomites" },
  { icon: Sunrise, from: 3, to: 5, caption: "First light" },
  { icon: TreePalm, from: 2, to: 3, caption: "Lisbon" },
  { icon: Snowflake, from: 1, to: 2, caption: "Tromsø" },
  { icon: Flower2, from: 4, to: 3, caption: "Kyoto" },
  { icon: Tent, from: 5, to: 3, caption: "Camp III" },
  { icon: Moon, from: 1, to: 4, caption: "Night drive" },
  { icon: Trees, from: 2, to: 1, caption: "Black Forest" },
  { icon: Sun, from: 3, to: 4, caption: "Mallorca" },
  { icon: Bird, from: 2, to: 4, caption: "Lagoon" },
  { icon: MountainSnow, from: 1, to: 5, caption: "Matterhorn" },
  { icon: Leaf, from: 2, to: 3, caption: "Botanical" },
];

const MAX_SHOTS = 16;

export function ImageTrail({ spacing = 56, lifetime = 900, size = 72, tilt = 14, hint = "Move across the board", className }: ImageTrailProps) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [touched, setTouched] = useState(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const next = useRef(0);
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const set = timers.current;
    return () => set.forEach((t) => window.clearTimeout(t));
  }, []);

  const spawn = (x: number, y: number) => {
    const id = next.current++;
    const shot: Shot = { id, x, y, rot: (Math.random() * 2 - 1) * tilt, art: id % ART.length };
    setShots((list) => [...list.slice(-(MAX_SHOTS - 1)), shot]);
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      setShots((list) => list.filter((s) => s.id !== id));
    }, lifetime);
    timers.current.add(t);
  };

  return (
    <div
      role="img"
      aria-label="A board that leaves a trail of travel photos behind the pointer"
      className={cn("relative h-60 w-full touch-pan-y overflow-hidden rounded-2xl border bg-muted/50 select-none", className)}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        if (!last.current) {
          last.current = { x, y };
          return;
        }
        if (Math.hypot(x - last.current.x, y - last.current.y) < spacing) return;
        last.current = { x, y };
        setTouched(true);
        spawn(x, y);
      }}
      onPointerLeave={() => (last.current = null)}
    >
      <motion.p
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-muted-foreground"
        animate={{ opacity: touched ? 0 : 1 }}
      >
        {hint}
      </motion.p>
      <AnimatePresence>
        {shots.map((s, i) => {
          const art = ART[s.art];
          const Icon = art.icon;
          return (
            <motion.figure
              key={s.id}
              aria-hidden
              className="pointer-events-none absolute m-0 overflow-hidden rounded-lg border-[3px] border-card bg-card shadow-raised"
              style={{ left: s.x, top: s.y, width: size, height: size * 1.2, marginLeft: -size / 2, marginTop: (-size * 1.2) / 2, zIndex: i }}
              initial={{ opacity: 0, scale: 0.4, rotate: s.rot * 2 }}
              animate={{ opacity: 1, scale: 1, rotate: s.rot }}
              exit={{ opacity: 0, scale: 0.7, y: 18, rotate: s.rot * 1.5, transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
              transition={{ type: "spring", stiffness: 520, damping: 24 }}
            >
              <div
                className="flex h-[78%] items-center justify-center"
                style={{ background: `linear-gradient(150deg, var(--chart-${art.from}), var(--chart-${art.to}))`, color: "var(--primary-foreground)" }}
              >
                <Icon className="size-[38%] opacity-90" />
              </div>
              <figcaption className="truncate px-1 pt-0.5 text-center text-[9px] font-medium leading-tight text-muted-foreground">{art.caption}</figcaption>
            </motion.figure>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
