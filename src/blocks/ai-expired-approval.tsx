// AI expired approval: an agent's permission request that nobody answered in
// time. While Waiting, a ring around the icon drains as the countdown runs; at
// zero the request lapses into Expired and the buttons turn into "Request
// again". Two more end states cover the unhappy paths: Timed out (the approver's
// side never replied) and Failed (the request could not be delivered), both
// with Retry. Approving ends in Approved. The switcher underneath jumps between
// the five states so each one can be inspected; changing the `status` prop does
// the same from outside.
//
// Accessibility: the card is a labelled group with a polite live status line;
// the ring is decorative and the remaining time is also written as text.

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CircleX, Clock, Hourglass, RotateCcw, ShieldCheck, TimerOff } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type ApprovalStatus = "Waiting" | "Expired" | "Timed out" | "Failed" | "Approved";
export const APPROVAL_STATUSES: ApprovalStatus[] = ["Waiting", "Expired", "Timed out", "Failed", "Approved"];

export type AiExpiredApprovalProps = {
  status?: ApprovalStatus;
  /** Seconds the request stays open while Waiting. */
  seconds?: number;
  action?: string;
  detail?: string;
  showSwitcher?: boolean;
  sound?: boolean;
  className?: string;
};

const R = 20;
const C = 2 * Math.PI * R;

const META: Record<ApprovalStatus, { icon: typeof Clock; tone: string; title: string; text: string }> = {
  Waiting: { icon: Hourglass, tone: "text-primary", title: "Waiting for approval", text: "The agent is paused until you answer." },
  Expired: { icon: TimerOff, tone: "text-warning", title: "Request expired", text: "No one answered in time, so the agent stopped." },
  "Timed out": { icon: Clock, tone: "text-warning", title: "Approver did not respond", text: "The approval service never replied." },
  Failed: { icon: CircleX, tone: "text-destructive", title: "Could not send request", text: "The request failed before it reached you." },
  Approved: { icon: ShieldCheck, tone: "text-success", title: "Approved", text: "The agent is continuing with your go-ahead." },
};

export function AiExpiredApproval({
  status: forced,
  seconds = 12,
  action = "Run database migration on production",
  detail = "migrate --env production (3 pending)",
  showSwitcher = true,
  sound = true,
  className,
}: AiExpiredApprovalProps) {
  const reduce = useReducedMotion();
  const [status, setStatus] = useState<ApprovalStatus>(forced ?? "Waiting");
  const [left, setLeft] = useState(seconds);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (forced) {
      setStatus(forced);
      setLeft(seconds);
      setCycle((c) => c + 1);
    }
  }, [forced, seconds]);

  useEffect(() => {
    if (status !== "Waiting") return;
    setLeft(seconds);
    const id = window.setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          window.clearInterval(id);
          setStatus("Expired");
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, seconds, cycle]);

  const go = (next: ApprovalStatus, sfx?: Parameters<typeof playSound>[0]) => {
    if (sound && sfx) playSound(sfx);
    setStatus(next);
    setCycle((c) => c + 1);
  };

  const m = META[status];
  const Icon = m.icon;
  const waiting = status === "Waiting";

  return (
    <div className={cn("flex w-80 max-w-full flex-col items-center gap-3", className)}>
      <div role="group" aria-label="Approval request" className="w-full overflow-hidden rounded-3xl border bg-card p-4 shadow-card">
        <div className="flex items-start gap-3">
          <div className="relative size-12 shrink-0" aria-hidden>
            <svg viewBox="0 0 48 48" className="size-12 -rotate-90 rtl:rotate-90 rtl:-scale-x-100">
              <circle cx="24" cy="24" r={R} fill="none" strokeWidth="3" className="stroke-muted" />
              <motion.circle
                cx="24"
                cy="24"
                r={R}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={C}
                className={cn("transition-[stroke] duration-300", waiting ? "stroke-primary" : status === "Approved" ? "stroke-success" : status === "Failed" ? "stroke-destructive" : "stroke-warning")}
                animate={{ strokeDashoffset: waiting ? C * (1 - left / seconds) : status === "Approved" ? 0 : C }}
                transition={reduce ? { duration: 0 } : waiting ? { duration: 1, ease: "linear" } : { type: "spring", stiffness: 160, damping: 22 }}
              />
            </svg>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={status} initial={reduce ? false : { scale: 0.4, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 480, damping: 28 }} className={cn("absolute inset-0 flex items-center justify-center", m.tone)}>
                <Icon className="size-5" />
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-snug">{action}</p>
            <code className="mt-1 block truncate rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground" dir="ltr">
              {detail}
            </code>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2" role="status" aria-live="polite">
          <div className="min-w-0">
            <p className={cn("text-xs font-medium", m.tone)}>{m.title}</p>
            <p className="text-[11px] text-muted-foreground">{m.text}</p>
          </div>
          {waiting && (
            <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-foreground" dir="ltr">
              0:{String(left).padStart(2, "0")}
            </span>
          )}
        </div>

        <div className="mt-3 flex justify-end gap-2">
          {waiting && (
            <>
              <button type="button" onClick={() => go("Failed", "error")} className="min-h-10 rounded-full px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                Deny
              </button>
              <button type="button" onClick={() => go("Approved", "success")} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <Check className="size-4" /> Approve
              </button>
            </>
          )}
          {(status === "Expired" || status === "Timed out" || status === "Failed") && (
            <button type="button" onClick={() => go("Waiting", "refresh")} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border bg-background px-4 text-sm font-medium transition-[background-color,transform] hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <RotateCcw className="size-4" /> {status === "Expired" ? "Request again" : "Retry"}
            </button>
          )}
          {status === "Approved" && <span className="inline-flex min-h-10 items-center text-xs text-muted-foreground">Nothing more to do</span>}
        </div>
      </div>

      {showSwitcher && (
        <div role="group" aria-label="Preview state" className="flex flex-wrap justify-center gap-1">
          {APPROVAL_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === status}
              onClick={() => go(s, "select")}
              className={cn("min-h-8 rounded-full px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", s === status ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
