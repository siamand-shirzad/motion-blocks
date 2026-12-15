// Access request: the "you need access" card for a locked file. Press
// "Request access" and the button turns into a sending spinner, then into a
// waiting state: the owner's avatar with a slow pulse and "Waiting for
// Dana…". When the request is approved (call `approve`, or let the demo
// auto-approve) the padlock's shackle springs open, the card tints green and
// the action becomes "Open file". Each step is announced in a live region.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, LoaderCircle } from "lucide-react";

import { cn } from "@/lib/cn";

export type AccessPhase = "locked" | "sending" | "pending" | "granted";

export type AccessRequestProps = {
  fileName?: string;
  owner?: string;
  /** Called when the request is sent. */
  onRequest?: () => void;
  onOpen?: () => void;
  /** Controlled phase; leave unset to let the card run itself. */
  phase?: AccessPhase;
  /** Approve automatically after this long in the pending state, in ms (0 = never). */
  autoApprove?: number;
  /** How lively the morphs are, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

const SAY: Record<AccessPhase, string> = { locked: "", sending: "Sending request", pending: "Request sent", granted: "Access granted" };

/** A padlock whose shackle lifts and swings open. */
function Padlock({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <motion.path
        d="M8 11V7a4 4 0 0 1 8 0v4"
        style={{ originX: 1, originY: 1 }}
        initial={false}
        animate={open ? { y: -3, rotate: 28 } : { y: 0, rotate: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 11 }}
      />
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <motion.circle cx="12" cy="16" r="1" fill="currentColor" initial={false} animate={{ scale: open ? 0 : 1 }} />
    </svg>
  );
}

export function AccessRequest({ fileName = "Q4 financial plan.xlsx", owner = "Dana Whitfield", onRequest, onOpen, phase: controlled, autoApprove = 2600, bounce = 30, corner = 18, className }: AccessRequestProps) {
  const [inner, setInner] = useState<AccessPhase>("locked");
  const phase = controlled ?? inner;
  const first = owner.split(" ")[0];
  const initials = owner.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const timer = useRef(0);

  useEffect(() => {
    if (controlled) return;
    if (phase === "sending") timer.current = window.setTimeout(() => setInner("pending"), 900);
    if (phase === "pending" && autoApprove) timer.current = window.setTimeout(() => setInner("granted"), autoApprove);
    return () => window.clearTimeout(timer.current);
  }, [phase, autoApprove, controlled]);

  const request = () => {
    if (phase !== "locked") return;
    setInner("sending");
    onRequest?.();
  };

  const spring = { type: "spring" as const, stiffness: 380, damping: 32 - bounce * 0.2 };
  const granted = phase === "granted";

  return (
    <motion.section
      layout
      aria-label={`Access to ${fileName}`}
      transition={spring}
      style={{ borderRadius: corner }}
      className={cn("w-80 max-w-full overflow-hidden border bg-card p-4 shadow-card transition-colors duration-500", granted && "border-success/50", className)}
    >
      <div className="flex items-start gap-3">
        <motion.span
          layout="position"
          animate={granted ? { scale: [1, 1.15, 1] } : { scale: 1 }}
          transition={{ duration: 0.4 }}
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-500", granted ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}
        >
          <Padlock open={granted} />
        </motion.span>
        <motion.div layout="position" className="min-w-0">
          <p className="truncate text-sm font-medium">{fileName}</p>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p
              key={granted ? "g" : "l"}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={spring}
              className="text-xs text-muted-foreground"
            >
              {granted ? `${first} gave you edit access` : `You need permission to view this file. ${owner} owns it.`}
            </motion.p>
          </AnimatePresence>
        </motion.div>
      </div>

      <motion.div layout="position" className="mt-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {(phase === "locked" || phase === "sending") && (
            <motion.button
              key="req"
              type="button"
              onClick={request}
              aria-busy={phase === "sending"}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              whileTap={{ scale: 0.97 }}
              transition={spring}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {phase === "sending" ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden /> : null}
              {phase === "sending" ? "Sending…" : "Request access"}
            </motion.button>
          )}
          {phase === "pending" && (
            <motion.div
              key="pending"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={spring}
              className="flex h-10 items-center gap-3 rounded-xl bg-muted px-3"
            >
              <span className="relative flex size-6 shrink-0 items-center justify-center" aria-hidden>
                <span className="absolute inset-0 rounded-full bg-primary/30 motion-safe:animate-ping" />
                <span className="relative flex size-6 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground">{initials}</span>
              </span>
              <p className="text-sm text-muted-foreground">
                Waiting for <span className="font-medium text-foreground">{first}</span> to approve…
              </p>
            </motion.div>
          )}
          {granted && (
            <motion.button
              key="open"
              type="button"
              onClick={onOpen}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              whileTap={{ scale: 0.97 }}
              transition={{ ...spring, delay: 0.15 }}
              className="group flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-success text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Open file
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden />
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
      <span className="sr-only" aria-live="polite">{SAY[phase]}</span>
    </motion.section>
  );
}
