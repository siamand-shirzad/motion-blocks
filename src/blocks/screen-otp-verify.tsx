// One-time-code verification screen: six digit boxes that behave like one field. Type to
// advance, Backspace to step back, arrow keys to move, paste a whole code anywhere, and
// iOS/Android offer the SMS code through autocomplete="one-time-code". The sixth digit
// submits automatically: boxes lift in a wave while verifying, then either turn green with a
// drawn tick or shake red and clear (the code 000000 is the demo's "wrong" code). A resend
// button counts down and can be pressed again when it reaches zero.
// Accessibility: the boxes are a labelled group of real inputs, each named "Digit n of 6";
// status and errors are announced through a polite live region; digits stay LTR in RTL.

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { ArrowLeft, LoaderCircle, MessageSquareText, RotateCcw, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenOtpVerifyProps = {
  /** Number of digits. */
  length?: number;
  /** Seconds before "Resend" is available again. */
  resendSeconds?: number;
  /** Destination shown in the copy. */
  destination?: string;
  className?: string;
};

type Status = "idle" | "verifying" | "success" | "error";

export function ScreenOtpVerify({ length = 6, resendSeconds = 30, destination = "+1 (415) ••• 0142", className }: ScreenOtpVerifyProps) {
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const [status, setStatus] = useState<Status>("idle");
  const [left, setLeft] = useState(resendSeconds);
  const [resent, setResent] = useState(0);
  const shake = useAnimationControls();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  useEffect(() => { refs.current[0]?.focus(); }, []);

  // resend countdown
  useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);

  const verify = useCallback(
    (code: string) => {
      setStatus("verifying");
      later(() => {
        if (code === "0".repeat(length)) {
          setStatus("error");
          void shake.start({ x: [0, -12, 12, -8, 8, -4, 0], transition: { duration: 0.45 } });
          later(() => {
            setDigits(Array(length).fill(""));
            setStatus("idle");
            refs.current[0]?.focus();
          }, 800);
        } else setStatus("success");
      }, 1100);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [length, shake],
  );

  const commit = (next: string[]) => {
    setDigits(next);
    if (next.every(Boolean)) verify(next.join(""));
  };

  const setAt = (i: number, raw: string) => {
    const chars = raw.replace(/\D/g, "");
    if (!chars) return;
    const next = [...digits];
    let k = i;
    for (const c of chars) {
      if (k >= length) break;
      next[k++] = c;
    }
    refs.current[Math.min(k, length - 1)]?.focus();
    commit(next);
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...digits];
      if (next[i]) next[i] = "";
      else if (i > 0) {
        next[i - 1] = "";
        refs.current[i - 1]?.focus();
      }
      setDigits(next);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      refs.current[i + (getComputedStyle(e.currentTarget).direction === "rtl" ? 0 : -1)]?.focus();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      refs.current[i + (getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1)]?.focus();
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!text) return;
    const next = Array.from({ length }, (_, k) => text[k] ?? "");
    refs.current[Math.min(text.length, length - 1)]?.focus();
    commit(next);
  };

  const resend = () => {
    setLeft(resendSeconds);
    setResent((n) => n + 1);
    setDigits(Array(length).fill(""));
    setStatus("idle");
    refs.current[0]?.focus();
  };

  const locked = status === "verifying" || status === "success";
  const message =
    status === "verifying" ? "Verifying…" : status === "success" ? "Verified. You’re all set." : status === "error" ? "That code didn’t match. Try again." : resent ? `A new code was sent to ${destination}.` : "";

  return (
    <div className={cn("relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 w-full opacity-70" preserveAspectRatio="none" viewBox="0 0 800 280">
        <defs>
          <radialGradient id="otp-g" cx="50%" cy="0%" r="70%">
            <stop offset="0" stopColor="var(--primary)" stopOpacity=".16" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="280" fill="url(#otp-g)" />
      </svg>

      <header className="relative flex items-center justify-between px-5 pt-5 @md:px-8">
        <button type="button" className="flex h-10 items-center gap-1.5 rounded-lg pe-3 ps-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ArrowLeft className="size-4 rtl:-scale-x-100" /> Back
        </button>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-success" /> Secure verification</span>
      </header>

      <main className="relative flex flex-1 items-center justify-center overflow-auto px-5 py-8">
        <div className="w-full max-w-[26rem] @md:rounded-3xl @md:border @md:bg-card @md:p-9 @md:shadow-raised">
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 340, damping: 18 }} className={cn("mx-auto flex size-14 items-center justify-center rounded-2xl transition-colors duration-300", status === "success" ? "bg-success/15 text-success" : status === "error" ? "bg-destructive/12 text-destructive" : "bg-primary/10 text-primary")}>
            <AnimatePresence mode="wait" initial={false}>
              {status === "success" ? (
                <motion.svg key="ok" viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden initial={{ scale: 0.5 }} animate={{ scale: 1 }}>
                  <motion.path d="M5 12.5 10 17.5 19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: "easeOut" }} />
                </motion.svg>
              ) : (
                <motion.span key="msg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><MessageSquareText className="size-7" /></motion.span>
              )}
            </AnimatePresence>
          </motion.div>

          <h1 className="mt-6 text-center text-2xl font-semibold tracking-tight">{status === "success" ? "Phone verified" : "Enter your code"}</h1>
          <p className="mx-auto mt-2 max-w-[19rem] text-center text-[15px] text-muted-foreground">
            {status === "success" ? "Thanks. Your number is confirmed and your account is protected." : <>We texted a {length}-digit code to <span className="whitespace-nowrap font-medium text-foreground" dir="ltr">{destination}</span>.</>}
          </p>

          <motion.div animate={shake} role="group" aria-label="One-time code" dir="ltr" className="mt-8 flex justify-center gap-2 @md:gap-2.5">
            {digits.map((d, i) => (
              <motion.div key={i} animate={status === "verifying" ? { y: [0, -6, 0] } : { y: 0 }} transition={status === "verifying" ? { duration: 0.5, repeat: Infinity, delay: i * 0.07 } : { type: "spring", stiffness: 400, damping: 24 }} className="relative">
                <input
                  ref={(el) => { refs.current[i] = el; }}
                  value={d}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  aria-label={`Digit ${i + 1} of ${length}`}
                  aria-invalid={status === "error"}
                  disabled={locked}
                  maxLength={length}
                  onChange={(e) => setAt(i, e.target.value)}
                  onKeyDown={(e) => onKey(i, e)}
                  onPaste={onPaste}
                  onFocus={(e) => e.currentTarget.select()}
                  className={cn(
                    "size-12 rounded-xl border bg-card text-center text-xl font-semibold tabular-nums shadow-card caret-transparent outline-none transition-[border-color,box-shadow,background-color,transform] @md:h-14 @md:w-12",
                    "focus-visible:-translate-y-0.5 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30",
                    d && "border-primary/60 bg-accent/50",
                    status === "success" && "border-success bg-success/10 text-success",
                    status === "error" && "border-destructive bg-destructive/10 text-destructive",
                  )}
                />
                {i === digits.findIndex((x) => !x) && status === "idle" && <span aria-hidden className="pointer-events-none absolute inset-x-3 bottom-2.5 h-0.5 rounded-full bg-primary/50 motion-safe:animate-pulse" />}
              </motion.div>
            ))}
          </motion.div>

          <div className="mt-5 flex h-6 items-center justify-center text-sm" aria-live="polite" role="status">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={status + resent} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }} className={cn("flex items-center gap-1.5", status === "error" ? "text-destructive" : status === "success" ? "text-success" : "text-muted-foreground")}>
                {status === "verifying" && <LoaderCircle className="size-4 motion-safe:animate-spin" />}
                {message}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className="mt-6 flex flex-col items-center gap-1 text-sm text-muted-foreground">
            {status === "success" ? (
              <button type="button" onClick={() => { setDigits(Array(length).fill("")); setStatus("idle"); setLeft(resendSeconds); refs.current[0]?.focus(); }} className="h-10 rounded-xl border bg-card px-4 font-medium text-foreground shadow-card transition-transform hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Replay</button>
            ) : (
              <>
                <span>Didn’t get it?</span>
                <button type="button" onClick={resend} disabled={left > 0 || locked} className="flex h-10 items-center gap-1.5 rounded-lg px-3 font-medium text-primary transition-[opacity,background-color] hover:bg-primary/8 disabled:text-muted-foreground disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <RotateCcw className="size-4" />
                  {left > 0 ? <>Resend in <span className="tabular-nums">0:{String(left).padStart(2, "0")}</span></> : "Resend code"}
                </button>
                <span className="mt-1 text-xs">Try <span className="font-mono">000000</span> to see the error state.</span>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
