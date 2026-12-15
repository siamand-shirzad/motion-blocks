// AI context cards: the knowledge chunks an agent retrieved before answering.
// Each card has a favicon-style initial tile, the source name, a snippet and a
// relevance bar that fills in once on mount. Hovering a card lifts it with a
// soft shadow while its neighbours step back; clicking (or Enter) expands the
// full passage with a height spring.
//
// Accessibility: each card header is a button with aria-expanded controlling
// the full passage; relevance is a role="meter" with a text value. Lift and
// bar-fill animations are skipped under prefers-reduced-motion.

import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type ContextChunk = { id: string; source: string; site: string; snippet: string; full: string; relevance: number };

export type AiContextCardsProps = {
  chunks?: ContextChunk[];
  /** How far a hovered card lifts, in px. */
  lift?: number;
  sound?: boolean;
  className?: string;
};

const CHUNKS: ContextChunk[] = [
  { id: "1", source: "Refund policy", site: "help.northwind.com", relevance: 94, snippet: "Customers can request a full refund within 30 days of purchase…", full: "Customers can request a full refund within 30 days of purchase. After 30 days, refunds are issued as account credit. Annual plans are refunded pro rata for unused months." },
  { id: "2", source: "Billing FAQ", site: "northwind.com/faq", relevance: 81, snippet: "Refunds return to the original payment method in 5 to 10 business days…", full: "Refunds return to the original payment method in 5 to 10 business days. Bank transfers may take up to 14 days. You will receive an email when the refund is issued." },
  { id: "3", source: "Support macro #112", site: "internal wiki", relevance: 63, snippet: "If the customer disputes a charge, offer credit before escalating…", full: "If the customer disputes a charge, offer account credit before escalating. Only escalate to finance when the amount exceeds 500 and the customer has declined credit twice." },
];

const HUES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)"];
const spring = { type: "spring", stiffness: 420, damping: 32 } as const;

export function AiContextCards({ chunks = CHUNKS, lift = 4, sound = true, className }: AiContextCardsProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className={cn("w-80 max-w-full space-y-2", className)} onMouseLeave={() => setHover(null)}>
      <p className="px-1 text-[11px] font-medium text-muted-foreground">
        <span className="tabular-nums">{chunks.length}</span> passages retrieved
      </p>
      {chunks.map((c, i) => {
        const isOpen = open === c.id;
        const lifted = hover === c.id && !reduce;
        const dim = hover !== null && hover !== c.id;
        return (
          <motion.div
            key={c.id}
            layout={!reduce}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: dim ? 0.62 : 1, y: lifted ? -lift : 0, scale: lifted ? 1.012 : 1 }}
            transition={{ ...spring, delay: reduce || hover ? 0 : i * 0.06 }}
            onMouseEnter={() => {
              if (hover !== c.id && sound) playSound("hover");
              setHover(c.id);
            }}
            className={cn("overflow-hidden rounded-2xl border bg-card transition-shadow duration-200", lifted ? "shadow-raised" : "shadow-card")}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`${uid}-${c.id}`}
              onFocus={() => setHover(c.id)}
              onBlur={() => setHover(null)}
              onClick={() => {
                if (sound) playSound(isOpen ? "close" : "open");
                setOpen(isOpen ? null : c.id);
              }}
              className="flex w-full items-start gap-3 p-3 text-start focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-primary-foreground" style={{ background: HUES[i % HUES.length] }} aria-hidden>
                {c.source.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium">{c.source}</span>
                  <span className="shrink-0 truncate text-[11px] text-muted-foreground" dir="ltr">{c.site}</span>
                </span>
                <span className={cn("mt-0.5 block text-xs leading-relaxed text-muted-foreground", !isOpen && "line-clamp-2")}>{isOpen ? c.full : c.snippet}</span>
                <span className="mt-2 flex items-center gap-2">
                  <span role="meter" aria-label="Relevance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.relevance} aria-valuetext={`${c.relevance} percent relevant`} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.span className="block h-full origin-left rounded-full bg-primary rtl:origin-right" initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${c.relevance}%` }} transition={{ type: "spring", stiffness: 120, damping: 22, delay: 0.2 + i * 0.08 }} />
                  </span>
                  <span className="w-8 text-end text-[11px] tabular-nums text-muted-foreground" dir="ltr">{c.relevance}%</span>
                </span>
              </span>
              <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div id={`${uid}-${c.id}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
                  <p className="border-t px-3 py-2 text-[11px] text-muted-foreground">
                    Retrieved from <span dir="ltr">{c.site}</span>, matched on the question terms.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}
