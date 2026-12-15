// Confirm send: a send button that asks once before it fires. The first press
// stretches it into "Tap again to send" with a line draining underneath;
// if the line runs out (or you press Escape) it settles back. The second
// press launches the paper plane off the button, shows "Sending…", then
// lands on "Sent". The width morphs between states with a layout spring.
// Every state change is announced through a polite live region; the plane
// flies toward the inline end, so it mirrors in RTL.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, LoaderCircle, Send } from "lucide-react";

import { cn } from "@/lib/cn";

type Phase = "idle" | "confirm" | "sending" | "sent";

export type ConfirmSendProps = {
  label?: string;
  confirmLabel?: string;
  /** Called on the second press. Return a promise to hold the "Sending…" state until it settles. */
  onSend?: () => void | Promise<void>;
  /** How long the confirm state waits for the second press, in ms. */
  confirmWindow?: number;
  /** How long "Sending…" shows when onSend does not return a promise, in ms. */
  sendTime?: number;
  /** How lively the width morph is, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const ANNOUNCE: Record<Phase, string> = { idle: "", confirm: "Press again to confirm sending", sending: "Sending", sent: "Sent" };

export function ConfirmSend({ label = "Send", confirmLabel = "Tap again to send", onSend, confirmWindow = 3000, sendTime = 1100, bounce = 30, className }: ConfirmSendProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [rtl, setRtl] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  // onSend runs in the click handler (once), the effect only waits on what it returned.
  const pending = useRef<void | Promise<void>>(undefined);

  // Each phase owns its own timer, so leaving a phase always cancels it.
  useEffect(() => {
    let t = 0;
    let live = true;
    if (phase === "confirm") t = window.setTimeout(() => setPhase("idle"), confirmWindow);
    if (phase === "sent") t = window.setTimeout(() => setPhase("idle"), 1800);
    if (phase === "sending") {
      const result = pending.current;
      const wait = result instanceof Promise ? result : new Promise<void>((r) => (t = window.setTimeout(r, sendTime)));
      wait.then(
        () => live && setPhase("sent"),
        () => live && setPhase("idle"),
      );
    }
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [phase, confirmWindow, sendTime]);

  const press = () => {
    if (btn.current) setRtl(getComputedStyle(btn.current).direction === "rtl");
    if (phase === "idle") setPhase("confirm");
    else if (phase === "confirm") {
      pending.current = onSend?.();
      setPhase("sending");
    }
  };

  const spring = { type: "spring" as const, stiffness: 420, damping: 34 - bounce * 0.24 };
  const dir = rtl ? -1 : 1;
  const confirming = phase === "confirm";

  return (
    <>
      <motion.button
        ref={btn}
        layout
        type="button"
        onClick={press}
        onKeyDown={(e) => {
          if (e.key === "Escape" && confirming) setPhase("idle");
        }}
        aria-disabled={phase === "sending" || phase === "sent" || undefined}
        transition={spring}
        whileTap={{ scale: 0.96 }}
        style={{ borderRadius: 999 }}
        className={cn(
          "relative inline-flex h-11 items-center gap-2 overflow-hidden px-5 text-sm font-medium shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          confirming ? "bg-foreground text-background" : phase === "sent" ? "bg-success text-primary-foreground" : "bg-primary text-primary-foreground",
          "transition-colors duration-300",
          className,
        )}
      >
        <motion.span layout="position" className="relative flex size-4 items-center justify-center" aria-hidden>
          <AnimatePresence mode="popLayout" initial={false}>
            {phase === "sending" ? (
              <motion.span key="spin" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <LoaderCircle className="size-4 motion-safe:animate-spin" />
              </motion.span>
            ) : phase === "sent" ? (
              <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 14 }}>
                <Check className="size-4" />
              </motion.span>
            ) : (
              <motion.span
                key="plane"
                initial={{ opacity: 0, x: -14 * dir, y: 10 }}
                animate={{ opacity: 1, x: 0, y: 0, rotate: confirming ? -12 * dir : 0 }}
                // The plane takes off: up and away toward the inline end.
                exit={{ x: 80 * dir, y: -46, rotate: -20 * dir, opacity: 0, transition: { duration: 0.45, ease: [0.5, 0, 0.75, 0] } }}
                transition={spring}
              >
                <Send className="size-4 rtl:-scale-x-100" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={phase}
            layout="position"
            initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
            transition={spring}
            className="whitespace-nowrap"
          >
            {phase === "idle" ? label : phase === "confirm" ? confirmLabel : phase === "sending" ? "Sending…" : "Sent"}
          </motion.span>
        </AnimatePresence>
        {/* Time left to confirm. */}
        {confirming && (
          <motion.span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-0.5 origin-[0%_50%] bg-background/60 rtl:origin-[100%_50%]"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: confirmWindow / 1000, ease: "linear" }}
          />
        )}
      </motion.button>
      <span className="sr-only" aria-live="polite">{ANNOUNCE[phase]}</span>
    </>
  );
}
