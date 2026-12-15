// Page ripple: a launcher grid where every press sends a wave across the page.
// A ring spreads from the exact point you pressed, and each tile bumps away
// from it as the wave front passes, nearer tiles first. Tiles are real
// <button>s; pressing one from the keyboard ripples from its centre. The grid
// flows in reading order, so it mirrors in RTL, and the wave follows the real
// press point. Reduced motion keeps the ring as a quick fade and skips the
// tile bump.

import { useRef, useState, type ComponentType, type MouseEvent as ReactMouseEvent } from "react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { Calendar, Camera, Clock, Cloud, Compass, Image, Mail, Map, MessageCircle, Notebook, Phone, Settings } from "lucide-react";

import { cn } from "@/lib/cn";

export type PageRippleItem = { label: string; icon: ComponentType<{ className?: string }>; tone?: 1 | 2 | 3 | 4 | 5 };

export type PageRippleProps = {
  items?: PageRippleItem[];
  /** Wave speed across the page, px per second. */
  speed?: number;
  /** How far tiles are pushed by the wave, 0–100. */
  strength?: number;
  /** Rings drawn per press, 1–3. */
  rings?: number;
  /** Columns in the grid. */
  columns?: number;
  onPress?: (item: PageRippleItem) => void;
  className?: string;
};

const DEFAULT_ITEMS: PageRippleItem[] = [
  { label: "Mail", icon: Mail, tone: 1 },
  { label: "Calendar", icon: Calendar, tone: 5 },
  { label: "Photos", icon: Image, tone: 4 },
  { label: "Camera", icon: Camera, tone: 2 },
  { label: "Messages", icon: MessageCircle, tone: 2 },
  { label: "Maps", icon: Map, tone: 3 },
  { label: "Weather", icon: Cloud, tone: 1 },
  { label: "Clock", icon: Clock, tone: 3 },
  { label: "Notes", icon: Notebook, tone: 3 },
  { label: "Phone", icon: Phone, tone: 2 },
  { label: "Compass", icon: Compass, tone: 5 },
  { label: "Settings", icon: Settings, tone: 1 },
];

type Ripple = { id: number; x: number; y: number; reach: number };

export function PageRipple({ items = DEFAULT_ITEMS, speed = 900, strength = 55, rings = 2, columns = 4, onPress, className }: PageRippleProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const tiles = useRef<(HTMLSpanElement | null)[]>([]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);
  const reduce = useReducedMotion();

  const fire = (x: number, y: number) => {
    const box = scope.current.getBoundingClientRect();
    const px = x - box.left;
    const py = y - box.top;
    // The ring must reach the farthest corner of the page.
    const reach = Math.max(Math.hypot(px, py), Math.hypot(box.width - px, py), Math.hypot(px, box.height - py), Math.hypot(box.width - px, box.height - py));
    const id = nextId.current++;
    setRipples((list) => [...list.slice(-4), { id, x: px, y: py, reach }]);
    if (reduce) return;

    const push = (strength / 100) * 10;
    tiles.current.forEach((tile) => {
      if (!tile) return;
      const r = tile.getBoundingClientRect();
      const dx = r.left + r.width / 2 - x;
      const dy = r.top + r.height / 2 - y;
      const d = Math.hypot(dx, dy) || 1;
      // Push falls off gently with distance so the far edge still feels the wave.
      const amount = push * (0.45 + 0.55 / (1 + d / 160));
      const ux = d > 1 ? dx / d : 0;
      const uy = d > 1 ? dy / d : 0;
      animate(
        tile,
        { x: [0, ux * amount, 0], y: [0, uy * amount, 0], scale: [1, 1 - amount / 120, 1] },
        { duration: 0.55, ease: [0.22, 1, 0.36, 1], times: [0, 0.35, 1], delay: d / speed },
      );
    });
  };

  const onTile = (item: PageRippleItem) => (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) {
      // Keyboard press: ripple from the tile's centre.
      const r = e.currentTarget.getBoundingClientRect();
      fire(r.left + r.width / 2, r.top + r.height / 2);
    } else fire(e.clientX, e.clientY);
    onPress?.(item);
  };

  return (
    <div
      ref={scope}
      className={cn("relative isolate overflow-hidden rounded-2xl border bg-card p-3 shadow-card", className)}
      onPointerDown={(e) => {
        // Presses on the empty page ripple too.
        if (e.target === e.currentTarget) fire(e.clientX, e.clientY);
      }}
    >
      <AnimatePresence>
        {ripples.flatMap((rp) =>
          Array.from({ length: Math.max(1, Math.min(3, rings)) }, (_, i) => (
            <motion.span
              key={`${rp.id}-${i}`}
              aria-hidden
              className="pointer-events-none absolute -z-10 rounded-full border-2 border-primary/50"
              style={{ left: rp.x, top: rp.y, width: 2, height: 2, marginLeft: -1, marginTop: -1, background: i === 0 ? "color-mix(in oklch, var(--primary) 7%, transparent)" : "transparent" }}
              initial={{ scale: 0, opacity: reduce ? 0.6 : 1 }}
              animate={{ scale: reduce ? 1 : rp.reach, opacity: 0 }}
              transition={{ duration: reduce ? 0.4 : (rp.reach / speed) * 1.25, delay: reduce ? 0 : i * 0.12, ease: [0.2, 0.7, 0.3, 1] }}
              onAnimationComplete={() => i === 0 && setRipples((list) => list.filter((r) => r.id !== rp.id))}
            />
          )),
        )}
      </AnimatePresence>
      <div className="grid gap-x-2 gap-y-2.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {items.map((item, i) => {
          const Icon = item.icon;
          const tone = `var(--chart-${item.tone ?? ((i % 5) + 1)})`;
          return (
            <button
              key={item.label}
              type="button"
              onClick={onTile(item)}
              className="group flex min-h-10 flex-col items-center gap-1 rounded-xl p-1 outline-none touch-manipulation focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span
                ref={(el) => {
                  tiles.current[i] = el;
                }}
                className="flex size-11 items-center justify-center rounded-[0.9rem] shadow-card transition-transform duration-150 group-active:scale-90"
                style={{ background: `linear-gradient(160deg, oklch(from ${tone} calc(l + 0.1) c h), ${tone})`, color: "var(--primary-foreground)" }}
              >
                <Icon className="size-5" />
              </span>
              <span className="max-w-full truncate text-[10px] font-medium text-muted-foreground">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
