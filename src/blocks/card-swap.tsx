// Card swap: a stack of cards where you drag the front card away and let go to
// send it to the back. It tilts as it travels, slips behind the others on
// release, and the next card springs forward. A short drag snaps back. The
// front card is focusable: → / Enter / Space sends it back and ← brings the
// last one forward; the previous and next buttons do the same, and the new
// front card is announced. Tilt follows the drag, so it is the same in RTL.

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useTransform } from "motion/react";
import { ChevronLeft, ChevronRight, Quote } from "lucide-react";

import { cn } from "@/lib/cn";

export type SwapCard = { id: string; quote: string; name: string; role: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type CardSwapProps = {
  cards?: SwapCard[];
  /** Vertical offset between stacked cards, in px. */
  offset?: number;
  /** Drag distance in px that sends the card to the back. */
  threshold?: number;
  /** Maximum tilt while dragging, in degrees. */
  tilt?: number;
  label?: string;
  className?: string;
};

const DEFAULT_CARDS: SwapCard[] = [
  { id: "1", quote: "We replaced three tools with this and our handoffs got twice as fast.", name: "Sara Lindqvist", role: "Head of Design, Northwind", tone: 1 },
  { id: "2", quote: "The first dashboard our finance team actually opens every morning.", name: "Daniel Okafor", role: "CFO, Brightline", tone: 2 },
  { id: "3", quote: "Setup took an afternoon. Support answered before I finished my coffee.", name: "Mei Tanaka", role: "Founder, Paperplane", tone: 4 },
  { id: "4", quote: "Our release notes finally read like they were written by humans.", name: "Lucas Moreau", role: "PM, Fieldwork", tone: 3 },
];

function Card({
  card,
  k,
  n,
  offset,
  threshold,
  tilt,
  onSend,
  onBack,
  claimFocus,
}: {
  card: SwapCard;
  k: number;
  n: number;
  offset: number;
  threshold: number;
  tilt: number;
  onSend: (fromKeyboard?: boolean) => void;
  onBack: (fromKeyboard?: boolean) => void;
  claimFocus: () => boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  // When the stack moved from the keyboard, focus follows the new front card.
  useEffect(() => {
    if (k === 0 && claimFocus()) el.current?.focus();
  }, [k, claimFocus]);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-tilt, tilt]);
  const front = k === 0;
  const tone = `var(--chart-${card.tone ?? 1})`;
  return (
    <motion.div
      ref={el}
      tabIndex={front ? 0 : -1}
      aria-hidden={!front || undefined}
      role={front ? "group" : undefined}
      aria-roledescription={front ? "card" : undefined}
      aria-label={front ? `${card.name}: ${card.quote}` : undefined}
      drag={front}
      dragSnapToOrigin
      dragElastic={0.75}
      onDragEnd={(_, info) => {
        const distance = Math.hypot(info.offset.x, info.offset.y);
        const speed = Math.hypot(info.velocity.x, info.velocity.y);
        if (distance > threshold || speed > 700) onSend(false);
      }}
      onKeyDown={(e) => {
        if (!front) return;
        if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSend(true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          onBack(true);
        }
      }}
      initial={false}
      animate={{ top: -k * offset, scale: 1 - k * 0.06, opacity: k > 2 ? 0 : 1 - k * 0.12 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      style={{ x, y, rotate, zIndex: n - k, transformOrigin: "50% 0%" }}
      className={cn(
        "absolute inset-x-0 flex h-40 select-none flex-col justify-between rounded-2xl border bg-card p-4 shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        front ? "cursor-grab touch-none active:cursor-grabbing" : "pointer-events-none",
      )}
    >
      <Quote className="size-5" style={{ color: tone }} aria-hidden />
      <p className="text-sm leading-snug text-pretty">{card.quote}</p>
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-full text-xs font-semibold" style={{ background: `color-mix(in oklch, ${tone} 22%, transparent)`, color: tone }}>
          {card.name.split(" ").map((w) => w[0]).join("")}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-xs font-semibold">{card.name}</span>
          <span className="truncate text-[11px] text-muted-foreground">{card.role}</span>
        </span>
      </div>
    </motion.div>
  );
}

export function CardSwap({ cards = DEFAULT_CARDS, offset = 12, threshold = 90, tilt = 10, label = "Customer stories", className }: CardSwapProps) {
  const [order, setOrder] = useState(() => cards.map((c) => c.id));
  const byId = new Map(cards.map((c) => [c.id, c]));
  const n = order.length;
  const keyed = useRef(false);
  const [claimFocus] = useState(() => () => {
    const yes = keyed.current;
    keyed.current = false;
    return yes;
  });
  const send = (fromKeyboard = false) => {
    keyed.current = fromKeyboard;
    setOrder((o) => [...o.slice(1), o[0]]);
  };
  const back = (fromKeyboard = false) => {
    keyed.current = fromKeyboard;
    setOrder((o) => [o[o.length - 1], ...o.slice(0, -1)]);
  };
  const current = byId.get(order[0]);
  const position = cards.findIndex((c) => c.id === order[0]) + 1;
  const btn = "flex size-10 items-center justify-center rounded-full border bg-card shadow-card hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div role="region" aria-roledescription="card stack" aria-label={label} className={cn("flex w-64 flex-col items-center gap-3", className)}>
      <div className="relative h-40 w-full" style={{ marginTop: Math.min(2, n - 1) * offset }}>
        {order.map((id, k) => {
          const card = byId.get(id);
          return card ? <Card key={id} card={card} k={k} n={n} offset={offset} threshold={threshold} tilt={tilt} onSend={send} onBack={back} claimFocus={claimFocus} /> : null;
        })}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} onClick={() => back()} aria-label="Previous card">
          <ChevronLeft className="size-4 rtl:-scale-x-100" />
        </button>
        <span dir="ltr" className="min-w-10 text-center text-xs tabular-nums text-muted-foreground" aria-live="polite">
          <span className="sr-only">{current?.name}, </span>
          {position} / {n}
        </span>
        <button type="button" className={btn} onClick={() => send()} aria-label="Next card">
          <ChevronRight className="size-4 rtl:-scale-x-100" />
        </button>
      </div>
    </div>
  );
}
