// Pipeline summary: a sales funnel. Each stage is a centred bar whose width is
// proportional to its deal count, so the funnel narrows as deals drop out; the
// connector between two stages shows the conversion percentage and how many
// fell away. Bars grow in from the centre with a stagger. Hover or focus a stage
// to dim the rest and open a detail card (value, average days in stage, share of
// the top of the funnel). A footer shows overall win rate.
//
// Accessibility: stages are focusable list items with a spoken summary;
// conversion figures are text, not just colour.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type PipelineStage = { id: string; name: string; deals: number; /** Total value of deals in the stage. */ value: number; /** Average days spent in the stage. */ days?: number };

export type PipelineSummaryProps = {
  stages?: PipelineStage[];
  currency?: string;
  /** Delay between stages growing in, in ms. */
  stagger?: number;
  /** Narrowest a bar may get, as % of the widest, so tiny stages stay readable. */
  minWidth?: number;
  className?: string;
};

const TONES = ["bg-chart-1", "bg-chart-1/85", "bg-chart-1/70", "bg-chart-1/55", "bg-success"];
const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export function PipelineSummary({ stages = [], currency = "$", stagger = 80, minWidth = 22, className }: PipelineSummaryProps) {
  const [hover, setHover] = useState<number | null>(null);
  const top = stages[0]?.deals || 1;
  const last = stages[stages.length - 1];
  const total = stages.reduce((a, s) => a + s.value, 0);

  return (
    <section aria-label="Pipeline summary" className={cn("w-full rounded-2xl border bg-card p-4 shadow-card", className)}>
      <header className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">Pipeline</h3>
        <p className="text-xs text-muted-foreground tabular-nums">{currency}{compact(total)} in play</p>
      </header>

      <ol onMouseLeave={() => setHover(null)}>
        {stages.map((s, i) => {
          const width = Math.max(minWidth, (s.deals / top) * 100);
          const prev = stages[i - 1];
          const conv = prev ? Math.round((s.deals / prev.deals) * 100) : 100;
          const active = hover === i;
          return (
            <li key={s.id} className="relative">
              {prev && (
                <div className="flex h-7 items-center justify-center gap-1.5 text-[11px] text-muted-foreground" aria-label={`${conv}% converted, ${prev.deals - s.deals} dropped`}>
                  <ArrowDown className="size-3" aria-hidden />
                  <span className={cn("font-semibold tabular-nums", conv < 50 ? "text-warning" : "text-foreground")}>{conv}%</span>
                  <span>advance</span>
                  <span className="opacity-60">· {prev.deals - s.deals} dropped</span>
                </div>
              )}
              <div
                tabIndex={0}
                aria-label={`${s.name}: ${s.deals} deals worth ${currency}${s.value.toLocaleString("en-US")}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className={cn("relative flex justify-center rounded-lg outline-none transition-opacity duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/50", hover !== null && !active && "opacity-40")}
              >
                <motion.div
                  className={cn("flex h-11 items-center justify-between gap-2 overflow-hidden rounded-lg px-3 text-primary-foreground", TONES[Math.min(i, TONES.length - 1)])}
                  initial={{ width: "0%", opacity: 0 }}
                  animate={{ width: `${width}%`, opacity: 1, scale: active ? 1.025 : 1 }}
                  transition={{ width: { type: "spring", stiffness: 140, damping: 22, delay: (i * stagger) / 1000 }, opacity: { delay: (i * stagger) / 1000, duration: 0.2 }, scale: { type: "spring", stiffness: 500, damping: 30 } }}
                >
                  <span className="truncate text-[13px] font-medium">{s.name}</span>
                  <span className="text-[13px] font-semibold tabular-nums">{s.deals}</span>
                </motion.div>

                <AnimatePresence>
                  {active && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ type: "spring", stiffness: 520, damping: 34 }}
                      className="pointer-events-none absolute -top-1 z-10 w-44 -translate-y-full rounded-xl border bg-popover p-2.5 text-xs shadow-raised"
                    >
                      <p className="mb-1 font-semibold">{s.name}</p>
                      <dl className="space-y-0.5 text-muted-foreground">
                        <div className="flex justify-between"><dt>Value</dt><dd className="font-medium text-foreground tabular-nums">{currency}{s.value.toLocaleString("en-US")}</dd></div>
                        <div className="flex justify-between"><dt>Share of top</dt><dd className="font-medium text-foreground tabular-nums">{Math.round((s.deals / top) * 100)}%</dd></div>
                        {s.days !== undefined && <div className="flex justify-between"><dt>Avg. time here</dt><dd className="font-medium text-foreground tabular-nums">{s.days} days</dd></div>}
                      </dl>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </li>
          );
        })}
      </ol>

      {last && stages.length > 1 && (
        <footer className="mt-3 flex items-center justify-between border-t pt-3 text-xs">
          <span className="text-muted-foreground">Win rate, first stage to {last.name.toLowerCase()}</span>
          <span className="font-semibold tabular-nums text-success">{((last.deals / top) * 100).toFixed(1)}%</span>
        </footer>
      )}
    </section>
  );
}
