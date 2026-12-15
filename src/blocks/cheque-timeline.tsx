// Cheque timeline: the life of one cheque as a vertical history. The header
// shows the cheque and its current status; below it every status change is a
// node on a line (who did it, when, and an optional note). Action buttons offer
// only the moves that make sense from the current status, each appending a new
// node that springs in while the line draws down to it. "Undo last step"
// removes the newest node and restores the previous status, with a short Undo
// window shown as a countdown so a mis-press can be taken back.
//
// The history is a real ordered list; the newest entry is announced through an
// aria-live region. Colour is paired with an icon and a label on every node.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Banknote, CircleCheck, Landmark, RotateCcw, Undo2, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ChequeEventKind = "received" | "deposited" | "cleared" | "bounced" | "returned";
export type ChequeEvent = { id: string; kind: ChequeEventKind; at: string; by: string; note?: string };

export type ChequeTimelineProps = {
  number?: string;
  payer?: string;
  bank?: string;
  amount?: number;
  currency?: string;
  events?: ChequeEvent[];
  /** How long the Undo toast stays, in seconds. */
  undoSeconds?: number;
  onChange?: (events: ChequeEvent[]) => void;
  className?: string;
};

const KINDS: Record<ChequeEventKind, { label: string; icon: LucideIcon; tone: string; ring: string }> = {
  received: { label: "Received", icon: Banknote, tone: "bg-chart-1 text-primary-foreground", ring: "text-chart-1" },
  deposited: { label: "Deposited at bank", icon: Landmark, tone: "bg-warning text-primary-foreground", ring: "text-warning" },
  cleared: { label: "Cleared", icon: CircleCheck, tone: "bg-success text-primary-foreground", ring: "text-success" },
  bounced: { label: "Bounced", icon: Ban, tone: "bg-destructive text-primary-foreground", ring: "text-destructive" },
  returned: { label: "Returned to hand", icon: RotateCcw, tone: "bg-muted-foreground text-primary-foreground", ring: "text-muted-foreground" },
};

const NEXT: Record<ChequeEventKind, ChequeEventKind[]> = {
  received: ["deposited"],
  returned: ["deposited"],
  deposited: ["cleared", "bounced"],
  bounced: ["returned"],
  cleared: [],
};

const EVENTS: ChequeEvent[] = [
  { id: "e1", kind: "received", at: "Dec 02, 10:14", by: "Maya Chen", note: "Handed over at the counter with order 4412." },
  { id: "e2", kind: "deposited", at: "Dec 09, 15:40", by: "Jonas Weber", note: "Branch deposit, slip 88213." },
];

const ACTION_LABEL: Record<ChequeEventKind, string> = { received: "Receive", deposited: "Mark deposited", cleared: "Mark cleared", bounced: "Mark bounced", returned: "Return to hand" };

export function ChequeTimeline({ number = "004821", payer = "Halden & Moore Interiors", bank = "Barclays", amount = 5400, currency = "GBP", events: initial = EVENTS, undoSeconds = 6, onChange, className }: ChequeTimelineProps) {
  const [events, setEvents] = useState(initial);
  const [undo, setUndo] = useState<{ removed?: ChequeEvent; added?: string; at: number } | null>(null);
  const seq = useRef(10);
  const day = useRef(initial.length + 10);
  const last = events[events.length - 1];
  const current = KINDS[last.kind];
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);

  const commit = (next: ChequeEvent[]) => {
    setEvents(next);
    onChange?.(next);
  };
  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), undoSeconds * 1000);
    return () => window.clearTimeout(t);
  }, [undo, undoSeconds]);

  const advance = (kind: ChequeEventKind) => {
    const e: ChequeEvent = { id: `e${seq.current++}`, kind, at: `Dec ${String(day.current++).padStart(2, "0")}, 09:${String(10 + seq.current).slice(-2)}`, by: "You", note: kind === "bounced" ? "Returned unpaid: insufficient funds." : undefined };
    commit([...events, e]);
    setUndo({ added: e.id, at: Date.now() });
  };
  const removeLast = () => {
    if (events.length <= 1) return;
    const removed = last;
    commit(events.slice(0, -1));
    setUndo({ removed, at: Date.now() });
  };
  const restore = () => {
    if (undo?.removed) commit([...events, undo.removed]);
    else if (undo?.added) commit(events.filter((e) => e.id !== undo.added));
    setUndo(null);
  };

  return (
    <div className={cn("w-full max-w-md rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Cheque #{number} · {bank}</p>
          <p className="truncate text-base font-semibold">{payer}</p>
          <p dir="ltr" className="text-start text-lg font-semibold tabular-nums">{money}</p>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={last.kind} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} className={cn("flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium", current.ring)}>
            <current.icon className="size-3.5" /> {current.label}
          </motion.span>
        </AnimatePresence>
      </div>

      <ol className="mt-5" aria-label="Status history">
        <AnimatePresence initial={false}>
          {events.map((e, i) => {
            const k = KINDS[e.kind];
            const Icon = k.icon;
            const isLast = i === events.length - 1;
            return (
              <motion.li key={e.id} layout="position" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 14, height: 0 }} transition={{ type: "spring", stiffness: 420, damping: 34 }} className="relative flex gap-3 pb-5 last:pb-0">
                {!isLast && <motion.span aria-hidden initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 0 }} transition={{ duration: 0.35 }} className="absolute inset-y-8 start-[15px] w-0.5 rounded bg-border" />}
                <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 16 }} className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full", k.tone)}>
                  <Icon className="size-4" />
                </motion.span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-medium leading-tight">
                    {k.label}
                    <span className="text-[11px] font-normal text-muted-foreground">{e.at}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">by {e.by}</p>
                  {e.note && <p className="mt-1 rounded-lg bg-muted/70 px-2.5 py-1.5 text-xs">{e.note}</p>}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
      <p className="sr-only" aria-live="polite">Current status: {current.label}</p>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
        {NEXT[last.kind].map((k, i) => (
          <motion.button key={k} type="button" whileTap={{ scale: 0.96 }} onClick={() => advance(k)} className={cn("h-10 rounded-lg px-3.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", k === "bounced" ? "border text-destructive hover:bg-destructive/10" : i === 0 ? "bg-primary text-primary-foreground" : "border hover:bg-muted")}>
            {ACTION_LABEL[k]}
          </motion.button>
        ))}
        {NEXT[last.kind].length === 0 && <p className="text-xs text-muted-foreground">This cheque is settled.</p>}
        <button type="button" disabled={events.length <= 1} onClick={removeLast} className="ms-auto flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40">
          <Undo2 className="size-4" /> Undo last step
        </button>
      </div>

      <AnimatePresence>
        {undo && (
          <motion.div key={undo.at} role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="relative mt-3 flex items-center justify-between gap-3 overflow-hidden rounded-xl bg-foreground px-3.5 py-2.5 text-sm text-background">
            <span>{undo.removed ? `Removed “${KINDS[undo.removed.kind].label}”` : "Status updated"}</span>
            <button type="button" onClick={restore} className="h-8 rounded-md px-2 font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/60">{undo.removed ? "Restore" : "Undo"}</button>
            <motion.span aria-hidden initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: undoSeconds, ease: "linear" }} style={{ originX: 0 }} className="absolute inset-x-0 bottom-0 h-0.5 bg-background/60" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
