// AI filter table: status chips with live counts filter a list of agent runs.
// Rows leave and enter with AnimatePresence in popLayout mode, so the rest of
// the list glides into the gap on a spring instead of jumping. Chips are a
// radio-style group (arrow keys move, Space/Enter picks); the active chip has
// a shared-layout pill that slides between chips. Reduced motion is calmed by
// MotionConfig.

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { CircleCheck, CircleDashed, CircleX, LoaderCircle } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type RunStatus = "Running" | "Done" | "Failed" | "Queued";
export type RunRow = { id: string; task: string; agent: string; status: RunStatus; time: string };

export const SAMPLE_RUNS: RunRow[] = [
  { id: "a1", task: "Reconcile March invoices", agent: "Ledger", status: "Running", time: "2m" },
  { id: "a2", task: "Summarise support backlog", agent: "Scout", status: "Done", time: "14m" },
  { id: "a3", task: "Draft renewal emails", agent: "Quill", status: "Done", time: "31m" },
  { id: "a4", task: "Sync CRM contacts", agent: "Relay", status: "Failed", time: "1h" },
  { id: "a5", task: "Enrich 120 new leads", agent: "Scout", status: "Queued", time: "-" },
  { id: "a6", task: "Weekly pipeline digest", agent: "Quill", status: "Running", time: "5m" },
  { id: "a7", task: "Archive stale tickets", agent: "Relay", status: "Done", time: "2h" },
  { id: "a8", task: "Check card expiry notices", agent: "Ledger", status: "Queued", time: "-" },
];

const ICON = { Running: LoaderCircle, Done: CircleCheck, Failed: CircleX, Queued: CircleDashed } as const;
const TONE: Record<RunStatus, string> = { Running: "text-primary", Done: "text-success", Failed: "text-destructive", Queued: "text-muted-foreground" };
const FILTERS = ["All", "Running", "Done", "Failed", "Queued"] as const;
type Filter = (typeof FILTERS)[number];

export type AiFilterTableProps = {
  rows?: RunRow[];
  defaultFilter?: Filter;
  /** Layout spring stiffness. */
  stiffness?: number;
  /** Spring damping. */
  damping?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiFilterTable({ rows = SAMPLE_RUNS, defaultFilter = "All", stiffness = 420, damping = 34, corner = 16, sound = true, className }: AiFilterTableProps) {
  const [filter, setFilter] = useState<Filter>(defaultFilter);
  const count = (f: Filter) => (f === "All" ? rows.length : rows.filter((r) => r.status === f).length);
  const shown = filter === "All" ? rows : rows.filter((r) => r.status === filter);
  const spring = { type: "spring" as const, stiffness, damping };

  const pick = (f: Filter) => {
    if (f === filter) return;
    if (sound) playSound("select");
    setFilter(f);
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const i = FILTERS.indexOf(filter) + (rtl ? -dir : dir);
    const next = FILTERS[(i + FILTERS.length) % FILTERS.length];
    pick(next);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-f="${next}"]`)?.focus();
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("w-full max-w-md overflow-hidden border bg-card shadow-card", className)}>
      <LayoutGroup id="ai-filter-chips">
        <div role="radiogroup" aria-label="Filter by status" onKeyDown={onKey} className="flex gap-1 overflow-x-auto border-b p-2">
          {FILTERS.map((f) => {
            const on = f === filter;
            return (
              <button
                key={f}
                data-f={f}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => pick(f)}
                className={cn(
                  "relative flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "text-accent-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId="chip-pill" transition={spring} className="absolute inset-0 rounded-full bg-accent" />}
                <span className="relative">{f}</span>
                <span className="relative tabular-nums opacity-70">{count(f)}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>
      <ul className="relative p-1.5" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((r) => {
            const Icon = ICON[r.status];
            return (
              <motion.li
                key={r.id}
                layout
                initial={{ opacity: 0, scale: 0.96, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={spring}
                className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-muted/60"
              >
                <Icon aria-hidden className={cn("size-4 shrink-0", TONE[r.status], r.status === "Running" && "motion-safe:animate-spin")} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{r.task}</div>
                  <div className="text-xs text-muted-foreground">{r.agent} · {r.status}</div>
                </div>
                <span className="text-xs tabular-nums text-muted-foreground">{r.time}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing here.</li>}
      </ul>
    </div>
  );
}
