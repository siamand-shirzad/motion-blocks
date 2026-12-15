// Sales leaderboard: ranked sellers with a bar per person, scaled to the leader.
// Period tabs (Week / Month / Quarter) re-rank the list: rows slide to their new
// positions with a layout spring, bars grow to their new length and the amounts
// count up or down. The top three get medal badges. Hover or focus a row to
// dim the others and see their share of the team total and lead over the next.
//
// Accessibility: period tabs are a real tablist with arrow-key support, the
// list is an ordered list, and every row's rank, name and amount is plain text.

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Crown, Medal } from "lucide-react";

import { cn } from "@/lib/cn";

export type Seller = { id: string; name: string; /** Amount per period key. */ amounts: Record<string, number> };

export type SalesLeaderboardProps = {
  sellers?: Seller[];
  /** Tabs, in order. Each key must exist in every seller's `amounts`. */
  periods?: { key: string; label: string }[];
  defaultPeriod?: string;
  /** Currency prefix. */
  currency?: string;
  /** How many rows to show. */
  limit?: number;
  /** Spring stiffness of the bars. */
  stiffness?: number;
  className?: string;
};

const MEDALS = [
  { ring: "bg-warning/20 text-warning", label: "Gold" },
  { ring: "bg-muted-foreground/20 text-muted-foreground", label: "Silver" },
  { ring: "bg-chart-5/20 text-chart-5", label: "Bronze" },
];

function Money({ value, currency }: { value: number; currency: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => `${currency}${Math.round(v).toLocaleString("en-US")}`);
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

export function SalesLeaderboard({
  sellers = [],
  periods = [
    { key: "week", label: "Week" },
    { key: "month", label: "Month" },
    { key: "quarter", label: "Quarter" },
  ],
  defaultPeriod,
  currency = "$",
  limit = 6,
  stiffness = 120,
  className,
}: SalesLeaderboardProps) {
  const [period, setPeriod] = useState(defaultPeriod ?? periods[0]?.key ?? "");
  const [hover, setHover] = useState<string | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const ranked = [...sellers].sort((a, b) => (b.amounts[period] ?? 0) - (a.amounts[period] ?? 0)).slice(0, limit);
  const top = ranked[0]?.amounts[period] ?? 1;
  const total = sellers.reduce((a, s) => a + (s.amounts[period] ?? 0), 0);

  return (
    <section aria-label="Sales leaderboard" className={cn("w-full rounded-2xl border bg-card p-3 shadow-card", className)}>
      <header className="mb-3 flex items-center justify-between gap-2 px-1">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <Crown className="size-4 text-warning" aria-hidden />
          Top sellers
        </h3>
        <div role="tablist" aria-label="Period" className="relative flex rounded-full bg-muted p-0.5">
          {periods.map((p, i) => (
            <button
              key={p.key}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              tabIndex={period === p.key ? 0 : -1}
              onClick={() => setPeriod(p.key)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                const n = (i + (rtl ? -d : d) + periods.length) % periods.length;
                setPeriod(periods[n].key);
                tabs.current[n]?.focus();
              }}
              className={cn(
                "relative h-8 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                period === p.key ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {period === p.key && <motion.span layoutId="leaderboard-tab" className="absolute inset-0 rounded-full bg-card shadow-card" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
              <span className="relative">{p.label}</span>
            </button>
          ))}
        </div>
      </header>

      <ol className="space-y-1" onMouseLeave={() => setHover(null)}>
        {ranked.map((s, i) => {
          const amount = s.amounts[period] ?? 0;
          const medal = MEDALS[i];
          const next = ranked[i + 1]?.amounts[period];
          const active = hover === s.id;
          return (
            <motion.li
              key={s.id}
              layout
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              tabIndex={0}
              aria-label={`Rank ${i + 1}, ${s.name}, ${currency}${amount.toLocaleString("en-US")}`}
              onMouseEnter={() => setHover(s.id)}
              onFocus={() => setHover(s.id)}
              onBlur={() => setHover(null)}
              className={cn(
                "rounded-xl px-2 py-2 outline-none transition-[opacity,background-color] duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                hover && !active && "opacity-50",
                active && "bg-muted/60",
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums", medal ? medal.ring : "bg-muted text-muted-foreground")}>
                  {medal ? <Medal className="size-3.5" aria-label={medal.label} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
                <span className="text-sm font-semibold tabular-nums">
                  <Money value={amount} currency={currency} />
                </span>
              </div>
              <div className="ms-9 mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                <motion.div
                  className={cn("h-full origin-left rounded-full rtl:origin-right", i === 0 ? "bg-primary" : "bg-primary/55")}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: top ? amount / top : 0 }}
                  transition={{ type: "spring", stiffness, damping: 24, delay: i * 0.04 }}
                />
              </div>
              <motion.p
                initial={false}
                animate={{ height: active ? "auto" : 0, opacity: active ? 1 : 0 }}
                transition={{ duration: 0.18 }}
                className="ms-9 overflow-hidden text-[11px] text-muted-foreground"
              >
                <span className="block pt-1.5">
                  {total ? Math.round((amount / total) * 100) : 0}% of the team total
                  {next !== undefined && ` · ${currency}${(amount - next).toLocaleString("en-US")} ahead of #${i + 2}`}
                </span>
              </motion.p>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
