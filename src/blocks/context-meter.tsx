// Context meter: a small ring that shows how full an AI model's context window
// is, split by what is using it. Hover or focus it and a card opens with a
// segmented bar that fills in turn and a legend with token counts; the ring
// turns amber, then red, as the window nears its limit. The trigger is a real
// <button> whose label carries the totals, and the card is linked with
// aria-describedby. The card hangs from the inline end edge, so it mirrors in RTL.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type ContextSegment = { label: string; tokens: number; color?: string };

export type ContextMeterProps = {
  segments?: ContextSegment[];
  /** Context window size in tokens. */
  limit?: number;
  /** Ring diameter in px. */
  size?: number;
  /** Fraction (0–1) where the ring turns amber; red at the halfway point to full. */
  warnAt?: number;
  /** Show the percentage beside the ring. */
  showLabel?: boolean;
  className?: string;
};

const PALETTE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

const DEFAULT_SEGMENTS: ContextSegment[] = [
  { label: "System prompt", tokens: 3_200 },
  { label: "Tools", tokens: 11_800 },
  { label: "Attached files", tokens: 46_500 },
  { label: "Conversation", tokens: 62_400 },
];

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

export function ContextMeter({ segments = DEFAULT_SEGMENTS, limit = 200_000, size = 22, warnAt = 0.75, showLabel = true, className }: ContextMeterProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const used = segments.reduce((s, x) => s + x.tokens, 0);
  const frac = Math.min(1, used / limit);
  const pct = Math.round(frac * 100);
  const tone = frac >= warnAt + (1 - warnAt) / 2 ? "var(--destructive)" : frac >= warnAt ? "var(--warning)" : "var(--primary)";

  const stroke = 3;
  const r = (size - stroke) / 2;

  return (
    <div className={cn("relative inline-flex", className)} onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label={`Context ${pct}% full, ${used.toLocaleString("en-US")} of ${limit.toLocaleString("en-US")} tokens`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="flex h-10 items-center gap-2 rounded-full px-2.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={tone}
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: frac }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            style={{ transition: "stroke 400ms ease" }}
          />
        </svg>
        {showLabel && <span dir="ltr" className="tabular-nums">{pct}%</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            role="tooltip"
            className="absolute bottom-full end-0 z-10 mb-2 w-64 origin-bottom-right rounded-xl border bg-popover p-3.5 text-popover-foreground shadow-raised rtl:origin-bottom-left"
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
          >
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-medium">Context window</p>
              <p dir="ltr" className="text-xs tabular-nums text-muted-foreground">
                {compact(used)} / {compact(limit)}
              </p>
            </div>

            {/* Segments fill one after another from the inline start. */}
            <div className="mt-2.5 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
              {segments.map((s, i) => (
                <motion.span
                  key={s.label}
                  className="h-full first:rounded-s-full"
                  style={{ background: s.color ?? PALETTE[i % PALETTE.length] }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(s.tokens / limit) * 100}%` }}
                  transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.05 + i * 0.07 }}
                />
              ))}
            </div>

            <ul className="mt-3 space-y-1.5">
              {segments.map((s, i) => (
                  <motion.li
                    key={s.label}
                    className="flex items-center gap-2 text-xs"
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 + i * 0.05 }}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: s.color ?? PALETTE[i % PALETTE.length] }} />
                    <span className="flex-1 text-start">{s.label}</span>
                    <span dir="ltr" className="tabular-nums text-muted-foreground">{compact(s.tokens)}</span>
                  </motion.li>
              ))}
              <li className="flex items-center gap-2 border-t pt-1.5 text-xs">
                <span className="size-2 shrink-0 rounded-full bg-muted ring-1 ring-border" />
                <span className="flex-1 text-start">Free</span>
                <span dir="ltr" className="tabular-nums text-muted-foreground">{compact(Math.max(0, limit - used))}</span>
              </li>
            </ul>
            {frac >= warnAt && <p className="mt-2.5 text-[11px] text-muted-foreground">Older messages will be summarised soon to make room.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
