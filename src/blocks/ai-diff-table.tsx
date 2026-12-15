// AI diff table: an assistant proposes edits to a table and you review them
// cell by cell. "Review with AI" sends a soft scan band down the rows; as it
// passes, changed cells flip from the old value to old -> new (struck-through
// old, highlighted new). Each changed row gets Accept / Reject buttons, and
// "Accept all" settles whatever is left. Accepting writes the new value in
// with a brief flash, rejecting restores the old one. "Reset" starts over.
//
// Accessibility: a real <table> with column headers; a changed cell reads as
// "from X to Y" for screen readers (the visual strike-through is aria-hidden);
// row actions are labelled buttons and results go to a polite status line.
// The scan band is decorative and skipped under prefers-reduced-motion.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, RotateCcw, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type Fields = { name: string; price: string; stock: string; status: string };
export type DiffRow = { id: string; values: Fields; proposed?: Partial<Fields> };

export type AiDiffTableProps = {
  rows?: DiffRow[];
  /** Milliseconds the scan band spends per row. */
  sweepMs?: number;
  sound?: boolean;
  className?: string;
};

const ROWS: DiffRow[] = [
  { id: "1", values: { name: "Oak desk, 140 cm", price: "$420", stock: "12", status: "Active" }, proposed: { price: "$449" } },
  { id: "2", values: { name: "Standing frame", price: "$310", stock: "0", status: "Active" }, proposed: { stock: "0", status: "Sold out" } },
  { id: "3", values: { name: "Cable tray", price: "$29", stock: "84", status: "Active" } },
  { id: "4", values: { name: "Monitor arm", price: "$95", stock: "7", status: "Active" }, proposed: { price: "$89", stock: "25" } },
  { id: "5", values: { name: "Desk mat, grey", price: "$38", stock: "40", status: "Draft" }, proposed: { status: "Active" } },
];

const COLS: { key: keyof Fields; label: string; align?: "end" }[] = [
  { key: "name", label: "Product" },
  { key: "price", label: "Price", align: "end" },
  { key: "stock", label: "Stock", align: "end" },
  { key: "status", label: "Status" },
];

type Verdict = "pending" | "accepted" | "rejected";
const ROW_H = 48;
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

/** Only keys whose proposed value really differs count as a change. */
const changes = (r: DiffRow) => (Object.keys(r.proposed ?? {}) as (keyof Fields)[]).filter((k) => r.proposed![k] !== r.values[k]);

export function AiDiffTable({ rows = ROWS, sweepMs = 420, sound = true, className }: AiDiffTableProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<"idle" | "sweeping" | "review">("idle");
  const [at, setAt] = useState(-1); // index of the row the band is over
  const [verdict, setVerdict] = useState<Record<string, Verdict>>({});
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearInterval(timer.current), []);

  const changed = rows.filter((r) => changes(r).length > 0);
  const pending = changed.filter((r) => (verdict[r.id] ?? "pending") === "pending");

  const start = () => {
    if (sound) playSound("whoosh");
    setVerdict({});
    setPhase("sweeping");
    setAt(0);
    if (reduce) {
      setAt(rows.length);
      setPhase("review");
      return;
    }
    let i = 0;
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      i += 1;
      setAt(i);
      if (i >= rows.length) {
        window.clearInterval(timer.current);
        window.setTimeout(() => setPhase("review"), sweepMs);
      }
    }, sweepMs);
  };
  const reset = () => {
    window.clearInterval(timer.current);
    if (sound) playSound("refresh");
    setPhase("idle");
    setAt(-1);
    setVerdict({});
  };
  const decide = (id: string, v: Verdict) => {
    if (sound) playSound(v === "accepted" ? "check" : "uncheck");
    setVerdict((s) => ({ ...s, [id]: v }));
  };
  const acceptAll = () => {
    if (sound) playSound("success");
    setVerdict((s) => ({ ...s, ...Object.fromEntries(pending.map((r) => [r.id, "accepted" as Verdict])) }));
  };

  const accepted = changed.filter((r) => verdict[r.id] === "accepted").length;
  const rejected = changed.filter((r) => verdict[r.id] === "rejected").length;

  return (
    <div className={cn("w-[34rem] max-w-full overflow-hidden rounded-3xl border bg-card shadow-card", className)}>
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <span className="flex size-7 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Sparkles className="size-3.5" />
        </span>
        <p role="status" aria-live="polite" className="min-w-0 flex-1 truncate text-sm">
          {phase === "idle" && "Catalog, 5 products"}
          {phase === "sweeping" && "Reading the catalog…"}
          {phase === "review" && (pending.length > 0 ? `${pending.length} of ${changed.length} edits to review` : `${accepted} accepted, ${rejected} rejected`)}
        </p>
        {phase === "idle" && (
          <button type="button" onClick={start} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <Sparkles className="size-3.5" /> Review with AI
          </button>
        )}
        {phase === "review" && (
          <>
            <button type="button" aria-label="Reset" onClick={reset} className="flex size-10 items-center justify-center rounded-full text-muted-foreground transition-[background-color,transform] hover:bg-muted hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <RotateCcw className="size-4" />
            </button>
            <button type="button" disabled={pending.length === 0} onClick={acceptAll} className="min-h-10 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card transition-[opacity,transform] active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Accept all
            </button>
          </>
        )}
      </div>

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[30rem] border-collapse text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-muted-foreground">
              {COLS.map((c) => (
                <th key={c.key} scope="col" className={cn("h-9 px-4 font-medium", c.align === "end" ? "text-end" : "text-start")}>
                  {c.label}
                </th>
              ))}
              <th scope="col" className="w-24 px-3 text-end">
                <span className="sr-only">Review</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => {
              const diff = changes(r);
              const v = verdict[r.id] ?? "pending";
              const revealed = phase !== "idle" && ri < at && diff.length > 0;
              return (
                <tr key={r.id} style={{ height: ROW_H }} className={cn("border-t transition-colors duration-300", revealed && v === "pending" && "bg-accent/40")}>
                  {COLS.map((c) => {
                    const isChanged = diff.includes(c.key);
                    const next = r.proposed?.[c.key];
                    const showDiff = revealed && isChanged && v === "pending";
                    const final = isChanged && v === "accepted" ? next : r.values[c.key];
                    return (
                      <td key={c.key} dir={c.key === "name" || c.key === "status" ? undefined : "ltr"} className={cn("px-4 tabular-nums", c.align === "end" && "text-end", c.key === "name" && "font-medium")}>
                        {showDiff ? (
                          <motion.span initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring} className={cn("inline-flex items-center gap-1.5", c.align === "end" && "flex-row-reverse")}>
                            <span aria-hidden className="text-muted-foreground line-through decoration-destructive/60">{r.values[c.key]}</span>
                            <ArrowRight aria-hidden className="size-3 text-muted-foreground rtl:rotate-180" />
                            <span className="rounded-md bg-success/15 px-1.5 py-0.5 font-medium text-success">{next}</span>
                            <span className="sr-only">changed from {r.values[c.key]} to {next}</span>
                          </motion.span>
                        ) : (
                          <motion.span key={String(final) + v} initial={v === "accepted" && isChanged && !reduce ? { backgroundColor: "color-mix(in oklab, var(--success) 35%, transparent)" } : false} animate={{ backgroundColor: "color-mix(in oklab, var(--success) 0%, transparent)" }} transition={{ duration: 0.9 }} className="inline-block rounded-md px-0.5">
                            {final}
                          </motion.span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 text-end">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {revealed && v === "pending" ? (
                        <motion.span key="act" initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring} className="inline-flex gap-1">
                          {phase === "review" && (
                            <>
                              <button type="button" aria-label={`Reject edits to ${r.values.name}`} onClick={() => decide(r.id, "rejected")} className="flex size-9 items-center justify-center rounded-full border text-muted-foreground transition-[background-color,color,transform] hover:bg-destructive/10 hover:text-destructive active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                                <X className="size-4" />
                              </button>
                              <button type="button" aria-label={`Accept edits to ${r.values.name}`} onClick={() => decide(r.id, "accepted")} className="flex size-9 items-center justify-center rounded-full border text-muted-foreground transition-[background-color,color,transform] hover:bg-success/15 hover:text-success active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                                <Check className="size-4" />
                              </button>
                            </>
                          )}
                        </motion.span>
                      ) : v !== "pending" && diff.length > 0 && phase !== "idle" ? (
                        <motion.span key="done" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} className={cn("text-[11px] font-medium", v === "accepted" ? "text-success" : "text-muted-foreground")}>
                          {v === "accepted" ? "Accepted" : "Rejected"}
                        </motion.span>
                      ) : null}
                    </AnimatePresence>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <AnimatePresence>
          {phase === "sweeping" && !reduce && (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-9 h-12"
              style={{ backgroundImage: "linear-gradient(to bottom, transparent, color-mix(in oklab, var(--primary) 16%, transparent) 55%, color-mix(in oklab, var(--primary) 40%, transparent) 98%, var(--primary) 100%)", height: ROW_H }}
              initial={{ y: -ROW_H, opacity: 0 }}
              animate={{ y: (Math.min(at, rows.length) - 1) * ROW_H, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "tween", ease: "linear", duration: sweepMs / 1000 }}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
