// Card stack: a wallet of cards resting in a tight pile. Hover or focus the
// pile and it fans upward so every card shows; hover a single card and it lifts
// a little further. Pressing a card brings it to the front. On touch, the first
// tap spreads the pile and the next picks a card. Every card is a real button
// with aria-pressed, so keyboard users Tab through them (which also spreads the
// pile) and press Enter or Space. The tilt mirrors in RTL.

import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Wifi } from "lucide-react";

import { cn } from "@/lib/cn";

export type StackCard = { id: string; name: string; number: string; balance: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type CardStackProps = {
  cards?: StackCard[];
  defaultSelected?: string;
  onSelect?: (card: StackCard) => void;
  /** Distance between cards when spread, in px. */
  spread?: number;
  /** How far cards peek out while stacked, in px. */
  peek?: number;
  /** Rotation per card when spread, in degrees. */
  tilt?: number;
  className?: string;
};

const DEFAULT_CARDS: StackCard[] = [
  { id: "everyday", name: "Everyday", number: "4821", balance: "$2,480.12", tone: 1 },
  { id: "travel", name: "Travel", number: "0937", balance: "$860.40", tone: 4 },
  { id: "savings", name: "Savings", number: "5512", balance: "$14,205.00", tone: 2 },
];

const CARD_H = 128;

export function CardStack({ cards = DEFAULT_CARDS, defaultSelected, onSelect, spread = 44, peek = 10, tilt = 3, className }: CardStackProps) {
  const [front, setFront] = useState(defaultSelected ?? cards[0]?.id);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [lifted, setLifted] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const tapSpreads = useRef(false);
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  const open = hovered || focused;
  // The selected card sits in front (k = 0); the rest keep their order behind it.
  const order = [...cards.filter((c) => c.id === front), ...cards.filter((c) => c.id !== front)];
  const n = order.length;

  return (
    <div
      ref={root}
      role="group"
      aria-label="Cards"
      className={cn("relative w-60", className)}
      style={{ height: CARD_H + spread * (n - 1) + 8 }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
        setLifted(null);
      }}
      onFocus={(e) => e.target.matches(":focus-visible") && setFocused(true)}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setFocused(false);
        setHovered(false);
      }}
    >
      {order.map((card, k) => {
        const tone = `var(--chart-${card.tone ?? 1})`;
        const y = open ? -k * spread - (lifted === card.id ? 10 : 0) : -k * peek;
        return (
          <motion.button
            key={card.id}
            type="button"
            aria-pressed={card.id === front}
            aria-label={`${card.name} card ending ${card.number}, balance ${card.balance}`}
            onPointerEnter={(e) => e.pointerType === "mouse" && setLifted(card.id)}
            onPointerDown={(e) => (tapSpreads.current = e.pointerType !== "mouse" && !open)}
            onClick={() => {
              // On touch the first tap only spreads the pile.
              if (tapSpreads.current) {
                tapSpreads.current = false;
                setHovered(true);
                return;
              }
              setFront(card.id);
              setLifted(null);
              onSelect?.(card);
            }}
            initial={false}
            animate={{ y, rotate: open ? sign * k * -tilt : 0, scale: open ? 1 : 1 - k * 0.05 }}
            transition={{ type: "spring", stiffness: 380, damping: 26, mass: 0.8 }}
            style={{
              zIndex: n - k,
              height: CARD_H,
              background: `linear-gradient(140deg, color-mix(in oklch, ${tone} 78%, var(--foreground)), color-mix(in oklch, ${tone} 52%, var(--foreground)))`,
              color: "var(--card)",
              transformOrigin: "50% 100%",
            }}
            className="absolute inset-x-0 bottom-0 flex cursor-pointer flex-col justify-between rounded-2xl p-4 text-start shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex w-full items-start justify-between">
              <span className="text-sm font-semibold">{card.name}</span>
              <Wifi className="size-4 rotate-90 opacity-80" aria-hidden />
            </span>
            <span className="h-6 w-8 rounded-md opacity-70" style={{ background: "linear-gradient(135deg, color-mix(in oklch, var(--warning) 80%, var(--card)), var(--warning))" }} aria-hidden />
            <span className="flex w-full items-end justify-between">
              <span dir="ltr" className="font-mono text-xs tracking-widest opacity-85">•••• {card.number}</span>
              <span dir="ltr" className="text-sm font-semibold tabular-nums">{card.balance}</span>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
