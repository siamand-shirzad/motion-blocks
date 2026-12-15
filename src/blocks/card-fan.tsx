// Card fan: a neat pile of cards that opens into a hand when pressed. The pile
// is one button (aria-expanded); once fanned, each card is its own button and
// pressing one raises it and marks it chosen (aria-pressed). Escape, the
// Gather button or pressing the chosen card again closes the fan. Cards dip
// slightly under your finger as you press. In RTL the fan opens the other way
// round, so the first card sits at the inline start.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Layers } from "lucide-react";

import { cn } from "@/lib/cn";

export type FanCard = { id: string; name: string; caption?: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type CardFanProps = {
  cards?: FanCard[];
  defaultSelected?: string;
  onSelect?: (card: FanCard) => void;
  /** Angle between neighbouring cards when open, in degrees. */
  spread?: number;
  /** How far below the cards the fan pivots, in px. Larger is a flatter arc. */
  pivot?: number;
  /** How far the chosen card rises, in px. */
  lift?: number;
  label?: string;
  className?: string;
};

const DEFAULT_CARDS: FanCard[] = [
  { id: "ocean", name: "Ocean", caption: "Calm blues", tone: 1 },
  { id: "lagoon", name: "Lagoon", caption: "Fresh teal", tone: 2 },
  { id: "dune", name: "Dune", caption: "Warm sand", tone: 3 },
  { id: "orchid", name: "Orchid", caption: "Soft magenta", tone: 4 },
  { id: "ember", name: "Ember", caption: "Glowing red", tone: 5 },
];

const W = 80;
const H = 112;

export function CardFan({ cards = DEFAULT_CARDS, defaultSelected, onSelect, spread = 10, pivot = 180, lift = 22, label = "Themes", className }: CardFanProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(defaultSelected ?? cards[2]?.id);
  const root = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  const group = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  // Keep focus where it makes sense: on the chosen card when the pile opens
  // (its button is gone), on the toggle when the cards fold away.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    const active = document.activeElement;
    const inGroup = !!active && !!group.current?.contains(active);
    if (open && (active === document.body || active === null || !active.isConnected))
      group.current?.querySelector<HTMLElement>("[aria-pressed='true']")?.focus();
    else if (!open && inGroup) toggle.current?.focus();
  }, [open]);

  const n = cards.length;
  const chosen = cards.find((c) => c.id === selected);

  return (
    <div
      ref={root}
      className={cn("flex flex-col items-center gap-3", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <div ref={group} role="group" aria-label={label} className="relative h-40 w-80">
        {cards.map((card, i) => {
          const c = i - (n - 1) / 2;
          const isSel = card.id === selected;
          const tone = `var(--chart-${card.tone ?? 1})`;
          return (
            <motion.button
              key={card.id}
              type="button"
              tabIndex={open ? 0 : -1}
              aria-hidden={!open || undefined}
              aria-pressed={isSel}
              aria-label={`${card.name}${card.caption ? `, ${card.caption}` : ""}`}
              onClick={() => {
                if (isSel) return setOpen(false);
                setSelected(card.id);
                onSelect?.(card);
              }}
              initial={false}
              animate={{
                rotate: open ? sign * c * spread : sign * c * 1.6,
                x: open ? 0 : sign * c * 2,
                y: open && isSel ? -lift : 0,
              }}
              whileTap={open ? { scale: 0.95 } : undefined}
              transition={{ type: "spring", stiffness: 300, damping: 22, delay: open ? Math.abs(c) * 0.025 : 0 }}
              style={{ width: W, height: H, marginInlineStart: -W / 2, transformOrigin: `50% ${H + pivot}px`, zIndex: i }}
              className={cn(
                "absolute bottom-2 start-1/2 flex flex-col overflow-hidden rounded-xl border bg-card p-1.5 text-start shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                !open && "pointer-events-none",
              )}
            >
              <span
                className="relative h-14 w-full rounded-lg"
                style={{ background: `linear-gradient(150deg, ${tone}, color-mix(in oklch, ${tone} 45%, var(--card)))` }}
              >
                {isSel && (
                  <motion.span layoutId={`${uid}-check`} className="absolute end-1 top-1 flex size-4 items-center justify-center rounded-full bg-card" style={{ color: tone }}>
                    <Check className="size-3" strokeWidth={3} />
                  </motion.span>
                )}
              </span>
              <span className="mt-1.5 truncate px-0.5 text-xs font-semibold">{card.name}</span>
              <span className="flex gap-0.5 px-0.5 pt-1" aria-hidden>
                {[90, 60, 30].map((p) => (
                  <span key={p} className="size-2.5 rounded-full" style={{ background: `color-mix(in oklch, ${tone} ${p}%, var(--card))` }} />
                ))}
              </span>
            </motion.button>
          );
        })}
        {!open && (
          <button
            type="button"
            aria-expanded={false}
            aria-label={`Show ${n} ${label.toLowerCase()}`}
            onClick={() => setOpen(true)}
            style={{ width: W + 24, height: H + 8, marginInlineStart: -(W + 24) / 2 }}
            className="absolute bottom-0 start-1/2 z-50 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        )}
      </div>
      <div className="flex h-10 items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          {label.replace(/s$/, "")}: <span className="font-medium text-foreground">{chosen?.name ?? "None"}</span>
        </span>
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Layers className="size-3.5" />
          {open ? "Gather" : "Fan out"}
        </button>
      </div>
    </div>
  );
}
