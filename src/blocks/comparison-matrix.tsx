// Comparison matrix: a multi-tier plan and feature comparison table with a
// shared-pill billing cadence toggle, spotlighted active column, and filter
// to show only differences between plans.
//
// Accessibility: semantic table with scope headers, aria-pressed toggle pills,
// explicit check / dash labels for screen readers, and reduced-motion support.

import { useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Check, Minus } from "lucide-react";

import { cn } from "@/lib/cn";

export type ComparisonMatrixProps = {
  /** Start on annual billing. */
  annual?: boolean;
  /** Highlight only rows where tiers differ. */
  diffsOnly?: boolean;
  className?: string;
};

type TierKey = "starter" | "team" | "scale";

const TIERS: { key: TierKey; name: string; monthly: number; annual: number; tag?: string }[] = [
  { key: "starter", name: "Starter", monthly: 18, annual: 14 },
  { key: "team", name: "Team", monthly: 49, annual: 39, tag: "Popular" },
  { key: "scale", name: "Scale", monthly: 129, annual: 99 },
];

type Cell = boolean | string;

const FEATURES: { label: string; values: Record<TierKey, Cell> }[] = [
  { label: "Workspaces", values: { starter: "3", team: "Unlimited", scale: "Unlimited" } },
  { label: "Audit history", values: { starter: "30 days", team: "1 year", scale: "Unlimited" } },
  { label: "Shared templates", values: { starter: true, team: true, scale: true } },
  { label: "SAML SSO", values: { starter: false, team: true, scale: true } },
  { label: "Dedicated SLA", values: { starter: false, team: false, scale: true } },
];

export function ComparisonMatrix({ annual: initialAnnual = true, diffsOnly: initialDiffs = false, className }: ComparisonMatrixProps) {
  const reduced = useReducedMotion();
  const [annual, setAnnual] = useState(initialAnnual);
  const [diffsOnly, setDiffsOnly] = useState(initialDiffs);
  const [picked, setPicked] = useState<TierKey>("team");

  const visibleRows = diffsOnly
    ? FEATURES.filter((f) => !(f.values.starter === f.values.team && f.values.team === f.values.scale))
    : FEATURES;

  const spring = reduced ? { duration: 0.12 } : { type: "spring" as const, stiffness: 460, damping: 36 };

  return (
    <div className={cn("w-full max-w-2xl overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <LayoutGroup id="matrix-billing">
          <div role="group" aria-label="Billing cycle" className="inline-flex rounded-xl border bg-muted/60 p-0.5 text-xs">
            {([false, true] as const).map((isAnnual) => {
              const active = annual === isAnnual;
              return (
                <button
                  key={String(isAnnual)}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAnnual(isAnnual)}
                  className={cn(
                    "relative rounded-lg px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="matrix-billing-pill"
                      transition={spring}
                      className="absolute inset-0 rounded-lg bg-card shadow-card"
                    />
                  )}
                  <span className="relative z-10">{isAnnual ? "Annual · save 20%" : "Monthly"}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <button
          type="button"
          aria-pressed={diffsOnly}
          onClick={() => setDiffsOnly((d) => !d)}
          className={cn(
            "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            diffsOnly ? "border-primary/40 bg-primary/10 text-primary" : "bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          Differences only
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-start text-xs">
          <thead>
            <tr className="border-b">
              <th scope="col" className="w-40 px-4 py-3 text-start font-medium text-muted-foreground">Capability</th>
              {TIERS.map((tier) => {
                const active = picked === tier.key;
                const price = annual ? tier.annual : tier.monthly;
                return (
                  <th key={tier.key} scope="col" className={cn("px-3 py-3 text-start transition-colors", active && "bg-accent/45")}>
                    <button
                      type="button"
                      onClick={() => setPicked(tier.key)}
                      className="flex w-full flex-col items-start gap-0.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-foreground">
                        {tier.name}
                        {tier.tag && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">{tier.tag}</span>}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-foreground" dir="ltr">
                        ${price}
                        <span className="text-[11px] font-normal text-muted-foreground">/mo</span>
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibleRows.map((row) => (
              <motion.tr key={row.label} layout={!reduced} transition={spring}>
                <th scope="row" className="px-4 py-2.5 text-start font-medium text-foreground">{row.label}</th>
                {TIERS.map((tier) => {
                  const val = row.values[tier.key];
                  const active = picked === tier.key;
                  return (
                    <td key={tier.key} className={cn("px-3 py-2.5 transition-colors", active && "bg-accent/45")}>
                      {typeof val === "boolean" ? (
                        val ? (
                          <span className="inline-flex items-center gap-1 text-success">
                            <Check className="size-3.5 stroke-[2.5]" />
                            <span className="sr-only">Included</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-muted-foreground/50">
                            <Minus className="size-3.5" />
                            <span className="sr-only">Not included</span>
                          </span>
                        )
                      ) : (
                        <span className="font-medium text-foreground">{val}</span>
                      )}
                    </td>
                  );
                })}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
