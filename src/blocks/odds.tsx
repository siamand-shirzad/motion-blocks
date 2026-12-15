// Odds: a match card with three prices (home, draw, away) that drift as the
// market moves. A price that changes slides to its new value, flashing
// green with an up arrow or red with a down arrow. Press a price to pick it:
// the button fills, and a pick summary springs open underneath with the
// points it would earn; press again (or Clear) to drop it. Prices are real
// buttons with aria-pressed and labels that read the outcome and price.
// Prices and points stay left-to-right digits in RTL; the row of outcomes
// follows the page direction.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type OddsOutcome = { id: string; label: string; short: string; price: number };

export type OddsProps = {
  home?: string;
  away?: string;
  kickoff?: string;
  outcomes?: OddsOutcome[];
  /** How often prices move, 0 (frozen) to 100. */
  drift?: number;
  /** Colour price changes green/red. */
  flash?: boolean;
  /** Points staked on a pick, used for the "would earn" figure. */
  stake?: number;
  onPick?: (id: string | null) => void;
  className?: string;
};

const DEFAULT_OUTCOMES: OddsOutcome[] = [
  { id: "home", label: "Harbor City win", short: "1", price: 2.15 },
  { id: "draw", label: "Draw", short: "X", price: 3.4 },
  { id: "away", label: "Northvale win", short: "2", price: 3.1 },
];

function Price({ value, dir: move, flash }: { value: number; dir: 1 | -1 | 0; flash: boolean }) {
  return (
    <span dir="ltr" className="relative inline-flex h-5 items-center overflow-hidden tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: move >= 0 ? 14 : -14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: move >= 0 ? -14 : 14, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 34 }}
          className={cn("transition-colors duration-700", flash && move === 1 && "text-success", flash && move === -1 && "text-destructive")}
        >
          {value.toFixed(2)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function Odds({
  home = "Harbor City",
  away = "Northvale",
  kickoff = "Today · 19:45",
  outcomes = DEFAULT_OUTCOMES,
  drift = 50,
  flash = true,
  stake = 100,
  onPick,
  className,
}: OddsProps) {
  const [prices, setPrices] = useState(() => Object.fromEntries(outcomes.map((o) => [o.id, o.price])) as Record<string, number>);
  const [moves, setMoves] = useState<Record<string, 1 | -1 | 0>>({});
  const [pick, setPick] = useState<string | null>(null);

  const driftRef = useRef(drift);
  driftRef.current = drift;
  const idsRef = useRef(outcomes.map((o) => o.id));
  idsRef.current = outcomes.map((o) => o.id);
  useEffect(() => {
    let timer = 0;
    let clear = 0;
    const tick = () => {
      const d = driftRef.current;
      if (d > 0) {
        const ids = idsRef.current;
        const id = ids[Math.floor(Math.random() * ids.length)];
        const dirn: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        setPrices((p) => ({ ...p, [id]: Math.max(1.05, Math.round((p[id] + dirn * (0.05 + Math.floor(Math.random() * 3) * 0.05)) * 100) / 100) }));
        setMoves((m) => ({ ...m, [id]: dirn }));
        window.clearTimeout(clear);
        // The colour cue fades after a moment; the arrow goes with it.
        clear = window.setTimeout(() => setMoves({}), 1400);
      }
      timer = window.setTimeout(tick, d > 0 ? 3200 - d * 26 : 1000);
    };
    timer = window.setTimeout(tick, 1200);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, []);

  const choose = (id: string | null) => {
    setPick(id);
    onPick?.(id);
  };
  const picked = outcomes.find((o) => o.id === pick);

  return (
    <div className={cn("w-80 max-w-full rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>Premier Cup · Matchday 12</span>
        <span dir="ltr">{kickoff}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-sm font-semibold">
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-chart-1 text-[10px] font-bold text-primary-foreground">{home[0]}</span>
          <span className="truncate">{home}</span>
        </span>
        <span className="text-xs font-normal text-muted-foreground">vs</span>
        <span className="flex min-w-0 items-center justify-end gap-2">
          <span className="truncate">{away}</span>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-chart-5 text-[10px] font-bold text-primary-foreground">{away[0]}</span>
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Pick an outcome">
        {outcomes.map((o) => {
          const selected = pick === o.id;
          const move = moves[o.id] ?? 0;
          return (
            <motion.button
              key={o.id}
              type="button"
              aria-pressed={selected}
              aria-label={`${o.label}, ${prices[o.id].toFixed(2)}`}
              onClick={() => choose(selected ? null : o.id)}
              whileTap={{ scale: 0.94 }}
              transition={{ type: "spring", stiffness: 600, damping: 26 }}
              className={cn(
                "relative flex h-14 flex-col items-center justify-center rounded-xl border text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                selected ? "border-primary bg-primary text-primary-foreground" : "bg-muted/40 hover:bg-muted",
              )}
            >
              <span className={cn("text-[10px] font-medium", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>{o.short}</span>
              <span className="flex items-center gap-0.5">
                <Price value={prices[o.id]} dir={move} flash={flash && !selected} />
                <AnimatePresence>
                  {move !== 0 && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      className={cn(!selected && flash && (move === 1 ? "text-success" : "text-destructive"))}
                    >
                      {move === 1 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {picked && (
          <motion.div
            key="slip"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="overflow-hidden"
          >
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-accent px-3 py-1 text-accent-foreground">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{picked.label}</p>
                <p className="text-[11px] opacity-80">
                  <span dir="ltr" className="tabular-nums">{stake}</span> pts would earn{" "}
                  <span dir="ltr" className="font-semibold tabular-nums">{Math.round(stake * prices[picked.id])}</span> pts
                </p>
              </div>
              <button
                type="button"
                aria-label="Clear pick"
                onClick={() => choose(null)}
                className="-me-2 flex size-10 items-center justify-center rounded-lg outline-none hover:bg-card/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
