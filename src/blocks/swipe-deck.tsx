// Swipe deck: a stack of cards you sort with a flick. Drag the top card toward
// the inline end to keep it or toward the inline start to pass; past the
// threshold (or with enough speed) it flies off and the next card springs up
// from the stack. The card tilts as it moves and a stamp fades in to show which
// way it will go. Pass and Keep buttons and the ← / → keys do the same thing,
// and a polite live region announces each decision. In RTL the directions
// mirror: keep is toward the left.

import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { Heart, RotateCcw, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type SwipeDeckItem = { id: string; title: string; subtitle?: string; meta?: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type SwipeDeckProps = {
  items?: SwipeDeckItem[];
  onDecide?: (item: SwipeDeckItem, kept: boolean) => void;
  /** Distance in px the card must travel to count as a swipe. */
  threshold?: number;
  /** Tilt at the edge of a drag, in degrees. */
  tilt?: number;
  /** How many cards peek out from behind the top one. */
  depth?: number;
  /** Start again from the first card when the deck runs out. */
  loop?: boolean;
  label?: string;
  className?: string;
};

const DEFAULT_ITEMS: SwipeDeckItem[] = [
  { id: "1", title: "Maya Chen", subtitle: "Product designer", meta: "Lisbon · 6 yrs", tone: 1 },
  { id: "2", title: "Jonas Weber", subtitle: "Frontend engineer", meta: "Berlin · 4 yrs", tone: 2 },
  { id: "3", title: "Priya Raman", subtitle: "Design engineer", meta: "Remote · 8 yrs", tone: 3 },
  { id: "4", title: "Theo Martin", subtitle: "Motion designer", meta: "Paris · 3 yrs", tone: 4 },
  { id: "5", title: "Ana Souza", subtitle: "Brand designer", meta: "São Paulo · 5 yrs", tone: 5 },
];

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

function Card({
  item,
  onSwipe,
  threshold,
  tilt,
  sign,
}: {
  item: SwipeDeckItem;
  onSwipe: (kept: boolean) => void;
  threshold: number;
  tilt: number;
  sign: number;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-tilt, tilt]);
  const keepOpacity = useTransform(x, (v) => Math.min(1, Math.max(0, (v * sign) / threshold)));
  const passOpacity = useTransform(x, (v) => Math.min(1, Math.max(0, (-v * sign) / threshold)));
  const tone = `var(--chart-${item.tone ?? 1})`;
  return (
    <motion.div
      className="absolute inset-0 cursor-grab touch-pan-y select-none overflow-hidden rounded-2xl border bg-card shadow-raised active:cursor-grabbing"
      style={{ x, rotate, zIndex: 20 }}
      drag="x"
      dragElastic={0.9}
      dragMomentum={false}
      onDragEnd={(_, info) => {
        const travel = info.offset.x * sign;
        const speed = info.velocity.x * sign;
        if (Math.abs(travel) > threshold || Math.abs(speed) > 650) onSwipe(travel + speed * 0.1 > 0);
        else animate(x, 0, { type: "spring", stiffness: 500, damping: 32 });
      }}
      initial={{ scale: 0.94, y: 10 }}
      animate={{ scale: 1, y: 0 }}
      custom={0}
      exit="gone"
      variants={{ gone: (d: number) => ({ x: d * 360, opacity: 0, transition: { type: "spring", stiffness: 200, damping: 28, opacity: { duration: 0.3, delay: 0.1 } } }) }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
    >
      <div className="h-20" style={{ background: `linear-gradient(135deg, color-mix(in oklch, ${tone} 85%, transparent), color-mix(in oklch, ${tone} 35%, var(--card)))` }} />
      <div className="-mt-7 flex flex-col gap-1 px-4 pb-4">
        <span className="flex size-14 items-center justify-center rounded-full border-4 border-card text-base font-semibold text-primary-foreground" style={{ background: tone }}>
          {initials(item.title)}
        </span>
        <p className="mt-1 text-base font-semibold leading-tight">{item.title}</p>
        {item.subtitle && <p className="text-sm text-muted-foreground">{item.subtitle}</p>}
        {item.meta && <p className="text-xs text-muted-foreground">{item.meta}</p>}
      </div>
      <motion.span style={{ opacity: keepOpacity }} className="absolute end-3 top-3 rounded-md border-2 border-success px-2 py-0.5 text-xs font-bold tracking-wider text-success uppercase">
        Keep
      </motion.span>
      <motion.span style={{ opacity: passOpacity }} className="absolute start-3 top-3 rounded-md border-2 border-destructive px-2 py-0.5 text-xs font-bold tracking-wider text-destructive uppercase">
        Pass
      </motion.span>
    </motion.div>
  );
}

export function SwipeDeck({ items = DEFAULT_ITEMS, onDecide, threshold = 110, tilt = 14, depth = 2, loop = true, label = "Candidates", className }: SwipeDeckProps) {
  const [index, setIndex] = useState(0);
  const [exitDir, setExitDir] = useState(1);
  const [announce, setAnnounce] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const sign = () => (root.current && getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  const [dirSign, setDirSign] = useState(1);
  useLayoutEffect(() => setDirSign(sign()), []);

  const n = items.length;
  const done = !loop && index >= n;
  const at = (i: number) => items[((i % n) + n) % n];

  const decide = (kept: boolean) => {
    if (done || n === 0) return;
    const s = sign();
    setExitDir(kept ? s : -s);
    const item = at(index);
    setAnnounce(`${kept ? "Kept" : "Passed"} ${item.title}`);
    onDecide?.(item, kept);
    setIndex((i) => i + 1);
  };

  const visible = done ? [] : Array.from({ length: Math.min(depth + 1, loop ? depth + 1 : n - index) }, (_, k) => index + k);
  const btn = "flex size-11 items-center justify-center rounded-full border bg-card shadow-card transition-colors hover:bg-muted active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div ref={root} className={cn("flex flex-col items-center gap-4", className)}>
      <div
        ref={deck}
        role="group"
        aria-roledescription="card deck"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const right = e.key === "ArrowRight";
          decide(sign() === 1 ? right : !right);
        }}
        className="relative h-44 w-60 rounded-2xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {done && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-sm text-muted-foreground">
            All caught up
            <button
              type="button"
              onClick={() => {
                setIndex(0);
                deck.current?.focus();
              }}
              className={cn(btn, "size-10")}
              aria-label="Start over"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
        )}
        <AnimatePresence custom={exitDir}>
          {visible
            .slice()
            .reverse()
            .map((i) => {
              const k = i - index;
              const item = at(i);
              if (k === 0) return <Card key={i} item={item} onSwipe={decide} threshold={threshold} tilt={tilt} sign={dirSign} />;
              return (
                <motion.div
                  key={i}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-2xl border bg-card shadow-card"
                  initial={{ opacity: 0, scale: 1 - (k + 1) * 0.06, y: (k + 1) * 10 }}
                  animate={{ opacity: 1 - k * 0.25, scale: 1 - k * 0.06, y: k * 10 }}
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  style={{ zIndex: 10 - k }}
                >
                  <div className="h-20 rounded-t-2xl opacity-60" style={{ background: `var(--chart-${item.tone ?? 1})` }} />
                </motion.div>
              );
            })}
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-4">
        <button type="button" className={cn(btn, "text-destructive")} onClick={() => decide(false)} disabled={done} aria-label="Pass">
          <X className="size-5" />
        </button>
        <button type="button" className={cn(btn, "text-success")} onClick={() => decide(true)} disabled={done} aria-label="Keep">
          <Heart className="size-5" />
        </button>
      </div>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
