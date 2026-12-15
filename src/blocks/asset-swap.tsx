// Asset swap: a two-row converter (you pay / you get) with a round swap
// button between the rows. Press swap and the button spins while the two
// rows trade places with a springy layout move; what you were getting
// becomes what you pay. Type an amount and the other side updates at the
// current rate. The Convert button runs a short pending → done sequence.
// The amount field is a real labelled <input>; the swap button names both
// directions. Amounts and the rate line stay left-to-right digits in RTL,
// while the rows themselves follow the page direction.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownUp, Check, LoaderCircle } from "lucide-react";

import { cn } from "@/lib/cn";

export type SwapAsset = { code: string; name: string; symbol: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type AssetSwapProps = {
  from?: SwapAsset;
  to?: SwapAsset;
  /** How many `to` units one `from` unit buys. */
  rate?: number;
  defaultAmount?: number;
  /** Swap spin per press: a half turn or a full turn. */
  spin?: "half" | "full";
  /** Spring liveliness for the rows, 0–100. */
  bounce?: number;
  /** Show the rate line. */
  showRate?: boolean;
  onConvert?: (amount: number, from: SwapAsset, to: SwapAsset) => void;
  className?: string;
};

const TONES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];
const USD: SwapAsset = { code: "USD", name: "US dollar", symbol: "$", tone: 2 };
const EUR: SwapAsset = { code: "EUR", name: "Euro", symbol: "€", tone: 1 };
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function AssetSwap({ from = USD, to = EUR, rate = 0.9214, defaultAmount = 1000, spin = "half", bounce = 40, showRate = true, onConvert, className }: AssetSwapProps) {
  const [flipped, setFlipped] = useState(false);
  const [turns, setTurns] = useState(0);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [status, setStatus] = useState<"idle" | "busy" | "done">("idle");
  const uid = useId();
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const pay = flipped ? to : from;
  const get = flipped ? from : to;
  const r = flipped ? 1 / rate : rate;
  const n = Number(amount.replace(/,/g, ""));
  const valid = Number.isFinite(n) && n > 0;
  const out = valid ? n * r : 0;

  const swap = () => {
    setFlipped((f) => !f);
    setTurns((t) => t + 1);
    if (valid) setAmount(out.toFixed(2));
    setStatus("idle");
  };
  const convert = () => {
    if (!valid || status !== "idle") return;
    setStatus("busy");
    timers.current.push(
      window.setTimeout(() => {
        setStatus("done");
        onConvert?.(n, pay, get);
      }, 1000),
      window.setTimeout(() => setStatus("idle"), 2600),
    );
  };

  const spring = { type: "spring" as const, stiffness: 420, damping: 34 - bounce * 0.2 };
  const badge = (a: SwapAsset) => (
    <span className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-card py-1 ps-1 pe-3 shadow-card">
      <span className={cn("flex size-8 items-center justify-center rounded-full text-sm font-bold text-primary-foreground", TONES[(a.tone ?? 1) - 1])}>{a.symbol}</span>
      <span className="text-sm font-semibold">{a.code}</span>
    </span>
  );

  const rows = [
    { key: pay.code, role: "pay" as const, asset: pay },
    { key: get.code, role: "get" as const, asset: get },
  ];

  return (
    <div className={cn("w-80 max-w-full rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div className="relative flex flex-col gap-1.5">
        {rows.map((row) => (
          <motion.div key={row.key} layout transition={spring} className="flex items-center gap-3 rounded-xl bg-muted px-3 py-2.5" title={row.asset.name}>
            <div className="min-w-0 flex-1">
              <label htmlFor={`${uid}-${row.role}`} className="block text-[11px] text-muted-foreground">
                {row.role === "pay" ? "You pay" : "You get"}
              </label>
              {row.role === "pay" ? (
                <input
                  id={`${uid}-${row.role}`}
                  dir="ltr"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/[^\d.,]/g, ""));
                    setStatus("idle");
                  }}
                  className="w-full bg-transparent text-start text-xl font-semibold tabular-nums outline-none"
                />
              ) : (
                <output id={`${uid}-${row.role}`} dir="ltr" className="block truncate text-start text-xl font-semibold tabular-nums text-foreground/80">
                  {money(out)}
                </output>
              )}
            </div>
            {badge(row.asset)}
          </motion.div>
        ))}
        <motion.button
          type="button"
          aria-label={`Swap: pay in ${get.code}, get ${pay.code}`}
          onClick={swap}
          animate={{ rotate: turns * (spin === "full" ? 360 : 180) }}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="absolute start-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-card bg-primary text-primary-foreground shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 rtl:translate-x-1/2"
        >
          <ArrowDownUp className="size-4" aria-hidden />
        </motion.button>
      </div>

      {showRate && (
        <p className="mt-2 px-1 text-[11px] text-muted-foreground" dir="ltr">
          1 {pay.code} = <span className="tabular-nums">{r.toFixed(4)}</span> {get.code} · no fee
        </p>
      )}

      <motion.button
        type="button"
        onClick={convert}
        disabled={!valid}
        whileTap={{ scale: 0.97 }}
        className={cn(
          "relative mt-2 flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
          status === "done" ? "bg-success text-primary-foreground" : "bg-foreground text-background",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={status}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
            className="flex items-center gap-2"
          >
            {status === "busy" && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />}
            {status === "done" && <Check className="size-4" aria-hidden />}
            {status === "idle" ? `Convert ${pay.code} to ${get.code}` : status === "busy" ? "Converting…" : "Converted"}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <span className="sr-only" aria-live="polite">{status === "done" ? `Converted ${money(n)} ${pay.code}` : ""}</span>
    </div>
  );
}
