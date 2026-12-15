// Price flow: a pricing card where the price rolls like an odometer as you
// change the terms. Press Monthly / Yearly (a pill slides between them and
// a "save" badge pops in for yearly) or press − / + to change seats; each
// digit column rolls to its new value, rightmost first, and the billing
// line below follows. The period switch is a radio group, the seat
// buttons are real buttons, and the live price is announced politely. The
// figures stay left-to-right digits in RTL; the controls follow the page.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type PriceFlowProps = {
  plan?: string;
  /** Price per seat per month on monthly billing. */
  monthly?: number;
  /** Yearly discount, percent. */
  discount?: number;
  defaultSeats?: number;
  maxSeats?: number;
  currency?: string;
  /** Delay between digit columns, ms. */
  stagger?: number;
  /** How lively the digits land, 0–100. */
  bounce?: number;
  className?: string;
};

function Digit({ d, delay, bounce }: { d: number; delay: number; bounce: number }) {
  return (
    <span className="relative inline-block h-[1.1em] w-[0.6em] overflow-hidden">
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col items-center"
        initial={false}
        animate={{ y: `${-d * 1.1}em` }}
        transition={{ type: "spring", stiffness: 280, damping: 28 - bounce * 0.18, delay: delay / 1000 }}
      >
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n} className="flex h-[1.1em] items-center">{n}</span>
        ))}
      </motion.span>
    </span>
  );
}

function Rolling({ value, stagger, bounce }: { value: number; stagger: number; bounce: number }) {
  const chars = Math.round(value).toLocaleString("en-US").split("");
  let place = chars.filter((c) => /\d/.test(c)).length;
  return (
    <span className="inline-flex tabular-nums" aria-hidden>
      {chars.map((c, i) => {
        if (!/\d/.test(c)) return <span key={`s${chars.length - i}`}>{c}</span>;
        place -= 1;
        return <Digit key={`d${chars.length - i}`} d={Number(c)} delay={place * stagger} bounce={bounce} />;
      })}
    </span>
  );
}

export function PriceFlow({
  plan = "Team",
  monthly = 24,
  discount = 20,
  defaultSeats = 5,
  maxSeats = 250,
  currency = "$",
  stagger = 40,
  bounce = 40,
  className,
}: PriceFlowProps) {
  const [yearly, setYearly] = useState(true);
  const [seats, setSeats] = useState(defaultSeats);
  const id = useId();

  const perSeat = yearly ? monthly * (1 - discount / 100) : monthly;
  const perMonth = Math.round(perSeat * seats);
  const billed = yearly ? Math.round(perSeat * seats * 12) : perMonth;
  const periods = [
    { key: false, label: "Monthly" },
    { key: true, label: "Yearly" },
  ];

  return (
    <div className={cn("w-72 max-w-full rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{plan}</p>
        <div role="radiogroup" aria-label="Billing period" className="flex rounded-full bg-muted p-0.5">
          {periods.map((p) => {
            const on = yearly === p.key;
            return (
              <button
                key={p.label}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setYearly(p.key)}
                className={cn(
                  "relative h-10 rounded-full px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-full bg-card shadow-card" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                <span className="relative">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <p dir="ltr" className="flex items-start text-4xl font-semibold tracking-tight">
          <span className="mt-1 text-xl text-muted-foreground">{currency}</span>
          <Rolling value={perMonth} stagger={stagger} bounce={bounce} />
        </p>
        <div className="mb-1 flex flex-col items-start gap-1">
          <AnimatePresence initial={false}>
            {yearly && discount > 0 && (
              <motion.span
                initial={{ scale: 0.4, opacity: 0, rotate: -8 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.4, opacity: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 20 }}
                className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success"
              >
                Save <span dir="ltr">{discount}%</span>
              </motion.span>
            )}
          </AnimatePresence>
          <span className="text-xs text-muted-foreground">/ month</span>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
        <span className="sr-only">
          {currency}
          {perMonth} per month.{" "}
        </span>
        {yearly ? "Billed yearly: " : "Billed monthly: "}
        <span dir="ltr" className="font-medium text-foreground tabular-nums">
          {currency}
          {billed.toLocaleString("en-US")}
        </span>
      </p>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-muted/60 p-1 ps-3">
        <span className="text-xs text-muted-foreground">Seats</span>
        <div className="flex items-center">
          <motion.button
            type="button"
            aria-label="Remove a seat"
            disabled={seats <= 1}
            onClick={() => setSeats((s) => Math.max(1, s - 1))}
            whileTap={{ scale: 0.85 }}
            className="flex size-10 items-center justify-center rounded-lg outline-none hover:bg-card disabled:opacity-35 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Minus className="size-4" aria-hidden />
          </motion.button>
          <span dir="ltr" className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">{seats}</span>
          <motion.button
            type="button"
            aria-label="Add a seat"
            disabled={seats >= maxSeats}
            onClick={() => setSeats((s) => Math.min(maxSeats, s + 1))}
            whileTap={{ scale: 0.85 }}
            className="flex size-10 items-center justify-center rounded-lg outline-none hover:bg-card disabled:opacity-35 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Plus className="size-4" aria-hidden />
          </motion.button>
        </div>
      </div>
    </div>
  );
}
