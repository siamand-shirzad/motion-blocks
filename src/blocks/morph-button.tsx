// Morph button: one surface that changes shape with its job. "Join the
// waitlist" stretches open into an inline email form, the submit button
// shrinks into a spinner while sending, and the whole thing settles into a
// compact "You're on the list" pill before folding back into the button.
// It is one element morphing (layout animation with radius correction), not
// a popup, so nothing jumps.
// Opening moves focus into the email field; Escape or the close button folds
// it back and returns focus to the trigger. A bad address shakes the field
// and is announced. Logical spacing keeps it right in RTL.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { ArrowRight, Check, LoaderCircle, Mail, X } from "lucide-react";

import { cn } from "@/lib/cn";

type Phase = "idle" | "form" | "sending" | "done";

export type MorphButtonProps = {
  label?: string;
  placeholder?: string;
  successLabel?: string;
  /** Called with the email; resolve to finish. Defaults to a short fake delay. */
  onSubmit?: (email: string) => Promise<void> | void;
  /** How lively the shape lands, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px of the closed button (the form uses a little less). */
  corner?: number;
  /** Seconds the success pill stays before folding back; 0 keeps it. */
  resetAfter?: number;
  className?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function MorphButton({
  label = "Join the waitlist",
  placeholder = "you@company.com",
  successLabel = "You're on the list",
  onSubmit,
  bounce = 30,
  corner = 22,
  resetAfter = 2.5,
  className,
}: MorphButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const reduced = useReducedMotion();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 - bounce * 0.2 };
  const fade = { initial: { opacity: 0, filter: "blur(4px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(4px)" }, transition: { duration: reduced ? 0 : 0.18 } };

  // The default fake request; cleared if the block unmounts mid-send.
  const fakeTimer = useRef<number | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(fakeTimer.current);
    };
  }, []);

  // Focus follows the morph: into the field on open, back to the button on close.
  const returnFocus = useRef(false);
  useEffect(() => {
    if (phase === "form") input.current?.focus();
    if (phase === "idle" && returnFocus.current) {
      returnFocus.current = false;
      trigger.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== "done" || !resetAfter) return;
    const t = window.setTimeout(() => {
      setEmail("");
      setPhase("idle");
    }, resetAfter * 1000);
    return () => window.clearTimeout(t);
  }, [phase, resetAfter]);

  const close = () => {
    returnFocus.current = true;
    setError("");
    setPhase("idle");
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError("Enter a valid email address.");
      setShake((n) => n + 1);
      input.current?.focus();
      return;
    }
    setError("");
    setPhase("sending");
    await (onSubmit ? onSubmit(email.trim()) : new Promise<void>((r) => (fakeTimer.current = window.setTimeout(r, reduced ? 200 : 1100))));
    if (mounted.current) setPhase("done");
  };

  const radius = phase === "form" || phase === "sending" ? Math.max(8, corner - 6) : corner;
  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <motion.div
        layout
        transition={spring}
        style={{ borderRadius: radius }}
        className={cn(
          "relative overflow-hidden shadow-raised",
          phase === "idle" ? "bg-primary text-primary-foreground" : phase === "done" ? "bg-success text-primary-foreground" : "border bg-card",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {phase === "idle" && (
            <motion.button
              key="idle"
              ref={trigger}
              type="button"
              layout="position"
              onClick={() => setPhase("form")}
              className="flex h-11 items-center gap-2 px-5 text-sm font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
              {...fade}
            >
              <Mail className="size-4" aria-hidden />
              {label}
            </motion.button>
          )}
          {(phase === "form" || phase === "sending") && (
            <motion.form
              key="form"
              layout="position"
              onSubmit={submit}
              onKeyDown={(e) => e.key === "Escape" && phase === "form" && close()}
              aria-label={label}
              className="flex w-72 items-center gap-1 p-1.5"
              {...fade}
            >
              <button
                type="button"
                onClick={close}
                disabled={phase === "sending"}
                aria-label="Close"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-4" />
              </button>
              <motion.input
                ref={input}
                type="email"
                autoComplete="email"
                aria-label="Email address"
                aria-invalid={!!error}
                aria-describedby={error ? errorId : undefined}
                placeholder={placeholder}
                value={email}
                readOnly={phase === "sending"}
                onChange={(e) => setEmail(e.target.value)}
                // A new keyframe list on each failed try replays the shake.
                animate={shake && !reduced ? { x: shake % 2 ? [0, -6, 6, -4, 4, 0] : [0, 6, -6, 4, -4, 0] } : { x: 0 }}
                transition={{ duration: 0.35 }}
                className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground/70"
              />
              <motion.button
                layout
                type="submit"
                disabled={phase === "sending"}
                transition={spring}
                style={{ borderRadius: phase === "sending" ? 999 : Math.max(6, corner - 10) }}
                aria-label={phase === "sending" ? "Sending" : "Join"}
                className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 bg-primary px-3 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {phase === "sending" ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden /> : <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />}
              </motion.button>
            </motion.form>
          )}
          {phase === "done" && (
            <motion.div key="done" layout="position" role="status" className="flex h-11 items-center gap-2 px-5 text-sm font-medium whitespace-nowrap" {...fade}>
              <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 15, delay: 0.1 }} className="flex">
                <Check className="size-4" strokeWidth={3} aria-hidden />
              </motion.span>
              {successLabel}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <p id={errorId} role="alert" className="min-h-4 text-xs text-destructive">
        {error}
      </p>
    </div>
  );
}
