// Orbit cards: a ring of cards circling in shallow 3D. Drag sideways to spin
// the ring; let go and it glides on with your flick, then settles with the
// nearest card facing you. Pressing a card behind spins it to the front.
// Keyboard: the ring is one focusable group, ← / → step it and the card now in
// front is announced. The previous and next buttons do the same. In RTL the
// ring spins the other way, so "next" always moves toward the inline end.

import { useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { ChevronLeft, ChevronRight, Headphones } from "lucide-react";

import { cn } from "@/lib/cn";

export type OrbitCard = { id: string; title: string; subtitle?: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type OrbitCardsProps = {
  cards?: OrbitCard[];
  onChange?: (card: OrbitCard) => void;
  /** Radius of the ring in px. */
  radius?: number;
  /** How much cards at the back shrink and fade, 0 to 100. */
  depth?: number;
  /** Settle with a card exactly in front. */
  snap?: boolean;
  label?: string;
  className?: string;
};

const DEFAULT_CARDS: OrbitCard[] = [
  { id: "1", title: "Deep Focus", subtitle: "48 tracks", tone: 1 },
  { id: "2", title: "Morning Run", subtitle: "32 tracks", tone: 3 },
  { id: "3", title: "Late Night Jazz", subtitle: "27 tracks", tone: 4 },
  { id: "4", title: "Road Trip", subtitle: "61 tracks", tone: 5 },
  { id: "5", title: "Rainy Day", subtitle: "40 tracks", tone: 2 },
  { id: "6", title: "Sunday Brunch", subtitle: "35 tracks", tone: 1 },
];

const CARD_W = 96;
const CARD_H = 124;

function Orbiter({
  card,
  index,
  step,
  rot,
  radius,
  depth,
  sign,
  front,
  onPick,
}: {
  card: OrbitCard;
  index: number;
  step: number;
  rot: MotionValue<number>;
  radius: number;
  depth: number;
  sign: number;
  front: boolean;
  onPick: () => void;
}) {
  // Facing: 1 at the front of the ring, -1 at the back.
  const facing = useTransform(rot, (r) => Math.cos(((r + index * step) * Math.PI) / 180));
  const x = useTransform(rot, (r) => sign * Math.sin(((r + index * step) * Math.PI) / 180) * radius);
  const scale = useTransform(facing, (f) => 1 - (depth / 100) * 0.45 * (1 - (f + 1) / 2));
  const y = useTransform(facing, (f) => (1 - f) * -10);
  const opacity = useTransform(facing, (f) => 1 - (depth / 100) * 0.6 * (1 - (f + 1) / 2));
  const zIndex = useTransform(facing, (f) => Math.round(f * 100) + 100);
  const tone = `var(--chart-${card.tone ?? 1})`;
  return (
    <motion.button
      type="button"
      tabIndex={-1}
      aria-hidden={!front || undefined}
      aria-label={front ? undefined : `Show ${card.title}`}
      onClick={onPick}
      style={{ x, y, scale, opacity, zIndex, width: CARD_W, height: CARD_H, marginInlineStart: -CARD_W / 2, marginTop: -CARD_H / 2 }}
      className="absolute start-1/2 top-1/2 flex flex-col justify-end overflow-hidden rounded-2xl p-2.5 text-start shadow-raised"
    >
      <span className="absolute inset-0" style={{ background: `linear-gradient(160deg, color-mix(in oklch, ${tone} 70%, var(--card)), color-mix(in oklch, ${tone} 75%, var(--foreground)))` }} />
      <Headphones className="absolute end-2.5 top-2.5 size-4" style={{ color: "var(--card)" }} aria-hidden />
      <span className="relative text-xs font-semibold leading-tight" style={{ color: "var(--card)" }}>{card.title}</span>
      {card.subtitle && <span className="relative text-[10px] opacity-80" style={{ color: "var(--card)" }}>{card.subtitle}</span>}
    </motion.button>
  );
}

export function OrbitCards({ cards = DEFAULT_CARDS, onChange, radius = 110, depth = 60, snap = true, label = "Playlists", className }: OrbitCardsProps) {
  const n = cards.length;
  const step = 360 / n;
  const rot = useMotionValue(0);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const pan = useRef({ start: 0, moved: false });
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  // Degrees per px of drag, so the front card roughly follows the pointer.
  const degPerPx = 180 / (Math.PI * radius);
  const indexAt = (r: number) => (((-Math.round(r / step)) % n) + n) % n;

  const settle = (target: number, velocity = 0) => {
    const end = snap ? Math.round(target / step) * step : target;
    const i = indexAt(end);
    setActive(i);
    onChange?.(cards[i]);
    animate(rot, end, { type: "spring", stiffness: 140, damping: 22, velocity });
  };
  const go = (delta: number) => settle(Math.round(rot.get() / step) * step - delta * step);
  const pick = (i: number) => {
    if (pan.current.moved) return;
    // Shortest way round to card i.
    let diff = (((-i * step - rot.get()) % 360) + 540) % 360 - 180;
    if (Math.abs(diff) < 0.5) diff = 0;
    settle(rot.get() + diff);
  };

  const current = cards[active];
  const btn = "flex size-10 items-center justify-center rounded-full border bg-card shadow-card hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div ref={root} className={cn("flex flex-col items-center gap-2", className)}>
      <motion.div
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            go((e.key === "ArrowRight" ? 1 : -1) * sign);
          }
        }}
        onPanStart={() => {
          rot.stop();
          pan.current = { start: rot.get(), moved: true };
        }}
        onPan={(_, info) => rot.set(pan.current.start + info.offset.x * sign * degPerPx)}
        onPanEnd={(_, info) => {
          const v = info.velocity.x * sign * degPerPx;
          settle(rot.get() + v * 0.35, v);
          // Let the click that ends a drag pass without picking a card.
          window.setTimeout(() => (pan.current.moved = false), 0);
        }}
        className="relative h-40 w-80 cursor-grab touch-pan-y select-none rounded-2xl active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ perspective: 800 }}
      >
        {cards.map((card, i) => (
          <Orbiter key={card.id} card={card} index={i} step={step} rot={rot} radius={radius} depth={depth} sign={sign} front={i === active} onPick={() => pick(i)} />
        ))}
      </motion.div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} aria-label="Previous" onClick={() => go(-1)}>
          <ChevronLeft className="size-4 rtl:-scale-x-100" />
        </button>
        <p className="w-32 truncate text-center text-sm" aria-live="polite">
          <span className="font-medium">{current?.title}</span>
          <span className="sr-only">, {active + 1} of {n}</span>
        </p>
        <button type="button" className={btn} aria-label="Next" onClick={() => go(1)}>
          <ChevronRight className="size-4 rtl:-scale-x-100" />
        </button>
      </div>
    </div>
  );
}
