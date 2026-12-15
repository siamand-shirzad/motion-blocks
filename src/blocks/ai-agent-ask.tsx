// AI agent ask: the agent needs one tool it is not connected to yet, and asks
// first. The card shows a generic mark for the tool (drawn in SVG, not a real
// logo), what the agent wants to do with it, and Connect / Not now. Connect
// swaps the button for a spinner ("Connecting…") and settles into a connected
// state with a check; Not now folds the card into a one-line note with Undo.
//
// Accessibility: buttons are real buttons, the busy state sets aria-busy and
// disables the actions, and the result is announced in a polite live region.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, LoaderCircle, Plug, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type AgentTool = "Stripe" | "Linear" | "Figma";
export const AGENT_TOOLS: AgentTool[] = ["Stripe", "Linear", "Figma"];

export type AiAgentAskProps = {
  tool?: AgentTool;
  /** What the agent wants to do once connected. */
  reason?: string;
  /** Milliseconds the connecting spinner shows. */
  connectMs?: number;
  onConnect?: () => void;
  onDismiss?: () => void;
  sound?: boolean;
  className?: string;
};

const COPY: Record<AgentTool, { reason: string; scope: string; hue: string }> = {
  Stripe: { reason: "I need to look up last month's refunds to finish the revenue summary.", scope: "Read-only access to payments", hue: "var(--chart-1)" },
  Linear: { reason: "I can file the three bugs I found as issues and assign them to the right team.", scope: "Create and edit issues", hue: "var(--chart-4)" },
  Figma: { reason: "I want to read the checkout frame so my spacing suggestions match the design.", scope: "View files you choose", hue: "var(--chart-2)" },
};

/** Original, abstract marks: three of them, none a real logo. */
function Mark({ tool }: { tool: AgentTool }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden>
      {tool === "Stripe" && (
        <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M5 8c4-2 10-2 14 0" />
          <path d="M5 13c4-2 10-2 14 0" />
          <path d="M5 18c4-2 7-2 9-1" />
        </g>
      )}
      {tool === "Linear" && (
        <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="8" />
          <path d="M6.5 17.5 17.5 6.5M9 19.5 19.5 9" />
        </g>
      )}
      {tool === "Figma" && (
        <g fill="currentColor">
          <rect x="5" y="3" width="7" height="6" rx="3" />
          <rect x="12" y="3" width="7" height="6" rx="3" opacity=".6" />
          <rect x="5" y="9" width="7" height="6" rx="3" opacity=".8" />
          <circle cx="15.5" cy="12" r="3.5" opacity=".45" />
          <rect x="5" y="15" width="7" height="6" rx="3" opacity=".6" />
        </g>
      )}
    </svg>
  );
}

type Phase = "ask" | "connecting" | "connected" | "dismissed";
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function AiAgentAsk({ tool = "Stripe", reason, connectMs = 1600, onConnect, onDismiss, sound = true, className }: AiAgentAskProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("ask");
  const timer = useRef<number | undefined>(undefined);
  const info = COPY[tool];

  useEffect(() => {
    window.clearTimeout(timer.current);
    setPhase("ask");
  }, [tool]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const connect = () => {
    if (sound) playSound("press");
    setPhase("connecting");
    timer.current = window.setTimeout(() => {
      setPhase("connected");
      if (sound) playSound("success");
      onConnect?.();
    }, connectMs);
  };
  const dismiss = () => {
    if (sound) playSound("close");
    setPhase("dismissed");
    onDismiss?.();
  };
  const undo = () => {
    if (sound) playSound("open");
    setPhase("ask");
  };

  const busy = phase === "connecting";
  const chip = (
    <span className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl border bg-background shadow-card" style={{ color: info.hue }}>
      <Mark tool={tool} />
    </span>
  );

  return (
    <motion.div layout transition={spring} style={{ borderRadius: 24 }} className={cn("w-80 max-w-full overflow-hidden border bg-card shadow-card", className)} aria-busy={busy}>
      <AnimatePresence mode="popLayout" initial={false}>
        {phase === "dismissed" ? (
          <motion.div key="no" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 px-4 py-3">
            <p className="flex-1 text-xs text-muted-foreground">Okay, I will work without {tool}.</p>
            <button type="button" onClick={undo} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Undo2 className="size-3.5" /> Undo
            </button>
          </motion.div>
        ) : (
          <motion.div key="card" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4">
            <div className="flex items-center gap-3">
              {chip}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-tight">{phase === "connected" ? `${tool} connected` : `Connect ${tool}?`}</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <Plug className="size-3" /> {phase === "connected" ? "The agent can use it now" : info.scope}
                </p>
              </div>
              <AnimatePresence>
                {phase === "connected" && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 22 }} className="flex size-7 items-center justify-center rounded-full bg-success text-primary-foreground">
                    <Check className="size-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            {phase !== "connected" && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{reason ?? info.reason}</p>}
            {phase !== "connected" && (
              <div role="status" aria-live="polite" className="mt-4 flex justify-end gap-2">
                <button type="button" disabled={busy} onClick={dismiss} className="min-h-10 rounded-full px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  Not now
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={connect}
                  className="relative inline-flex min-h-10 min-w-32 items-center justify-center gap-2 overflow-hidden rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span key={busy ? "b" : "i"} initial={reduce ? false : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={spring} className="inline-flex items-center gap-2">
                      {busy ? (
                        <>
                          <LoaderCircle className="size-4 motion-safe:animate-spin" /> Connecting…
                        </>
                      ) : (
                        `Connect ${tool}`
                      )}
                    </motion.span>
                  </AnimatePresence>
                </button>
              </div>
            )}
            {phase === "connected" && (
              <p role="status" aria-live="polite" className="mt-3 rounded-xl bg-success/10 px-3 py-2 text-xs text-success">
                {info.scope}. You can disconnect any time in settings.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
