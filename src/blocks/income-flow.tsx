// Income flow: a waterfall that walks a monthly pay cheque down to what is
// left over. The first bar is income, each step after it hangs from the
// running balance and drops by what it costs, and the last bar is what you
// keep. Bars grow in one after another; dashed connectors carry the balance
// from step to step. Hovering (or focusing) a step lifts it, lights its
// connector, and the readout shows the amount, its share of income and the
// balance after it. Steps are buttons, and the arrow keys move between them.
// The flow runs from the inline start, so it mirrors in RTL; figures stay LTR.

import { useRef, useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type FlowStep = { label: string; amount: number };

export type IncomeFlowProps = {
  /** First entry is income (positive); the rest are costs (negative) or extra income (positive). */
  steps?: FlowStep[];
  /** Bar corner radius in px. */
  corner?: number;
  /** Gap between bars in px. */
  gap?: number;
  /** Draw the dashed balance connectors. */
  connectors?: boolean;
  /** Delay between bars as they grow in, in ms. */
  stagger?: number;
  height?: number;
  className?: string;
};

const DEFAULT_STEPS: FlowStep[] = [
  { label: "Salary", amount: 7200 },
  { label: "Side work", amount: 1200 },
  { label: "Taxes", amount: -1890 },
  { label: "Rent", amount: -1850 },
  { label: "Bills", amount: -420 },
  { label: "Food", amount: -690 },
  { label: "Fun", amount: -380 },
];

const usd = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US")}`;

export function IncomeFlow({ steps = DEFAULT_STEPS, corner = 5, gap = 8, connectors = true, stagger = 70, height = 150, className }: IncomeFlowProps) {
  const [active, setActive] = useState<number | null>(null);
  const row = useRef<HTMLDivElement>(null);

  // Running balance: each bar spans [before, after]; the final bar spans [0, end].
  let run = 0;
  const bars = steps.map((s) => {
    const from = run;
    run += s.amount;
    return { ...s, from, to: run, kind: s.amount >= 0 ? "in" : "out" } as const;
  });
  const kept = run;
  const all = [...bars, { label: "Saved", amount: kept, from: 0, to: kept, kind: "total" as const }];
  const income = steps.filter((s) => s.amount > 0).reduce((a, s) => a + s.amount, 0);
  const max = Math.max(...all.map((b) => Math.max(b.from, b.to)));
  const plot = height - 18;
  const yPx = (v: number) => (v / max) * plot;

  const cur = active === null ? null : all[active];
  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const next = e.key === (rtl ? "ArrowLeft" : "ArrowRight") ? i + 1 : e.key === (rtl ? "ArrowRight" : "ArrowLeft") ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    row.current?.querySelectorAll("button")[Math.max(0, Math.min(all.length - 1, next))]?.focus();
  };

  const tone = (k: "in" | "out" | "total") => (k === "in" ? "var(--chart-2)" : k === "out" ? "var(--chart-5)" : "var(--primary)");

  return (
    <div className={cn("w-full max-w-md", className)}>
      <div className="mb-3 flex items-end gap-2">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{cur ? cur.label : "Kept this month"}</div>
          <div dir="ltr" className="text-start text-lg font-semibold tabular-nums">{usd(cur ? cur.amount : kept)}</div>
        </div>
        <div className="ms-auto text-end text-[11px] leading-tight text-muted-foreground">
          {cur ? (
            <>
              <div dir="ltr" className="tabular-nums">{Math.round((Math.abs(cur.amount) / income) * 100)}% of income</div>
              {cur.kind !== "total" && <div dir="ltr" className="tabular-nums">Balance after: {usd(cur.to)}</div>}
            </>
          ) : (
            <div dir="ltr" className="tabular-nums">{Math.round((kept / income) * 100)}% savings rate</div>
          )}
        </div>
      </div>

      <div ref={row} className="flex items-stretch" style={{ gap, height }} onPointerLeave={() => setActive(null)}>
        {all.map((b, i) => {
          const lo = Math.min(b.from, b.to);
          const hi = Math.max(b.from, b.to);
          const on = active === i;
          const dim = active !== null && !on;
          const last = i === all.length - 1;
          return (
            <button
              key={b.label}
              type="button"
              aria-label={`${b.label}: ${usd(b.amount)}${b.kind === "total" ? "" : `, balance ${usd(b.to)}`}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onKeyDown={onKey(i)}
              className="relative flex min-w-0 flex-1 flex-col rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <div className="relative w-full" style={{ height: plot }}>
                <motion.div
                  className="absolute inset-x-0"
                  style={{ bottom: yPx(lo), borderRadius: corner, background: tone(b.kind), transformOrigin: b.kind === "out" ? "top" : "bottom" }}
                  initial={{ height: yPx(hi - lo), scaleY: 0 }}
                  animate={{ height: yPx(hi - lo), scaleY: 1, opacity: dim ? 0.35 : 1, y: on ? -3 : 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 26, scaleY: { type: "spring", stiffness: 260, damping: 24, delay: (i * stagger) / 1000 } }}
                />
                {connectors && !last && (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute start-full border-t border-dashed"
                    style={{ bottom: yPx(b.to), width: gap, borderColor: on ? "var(--foreground)" : "var(--muted-foreground)" }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: on ? 0.9 : 0.4 }}
                    transition={{ delay: active === null ? ((i + 1) * stagger) / 1000 : 0 }}
                  />
                )}
              </div>
              <span className={cn("mt-1 truncate text-center text-[10px] leading-[14px]", on ? "font-medium text-foreground" : "text-muted-foreground")}>{b.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
