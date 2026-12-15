// Reset-password flow in one screen: request (email) → email sent → choose a new password
// → done. The four states share one card and slide past each other (direction follows
// progress and mirrors in RTL) while a small progress rail and an illustration react: the
// envelope flies off when the request is sent, the lock closes when the password is saved.
// The "email sent" state offers a resend with cooldown and a demo shortcut for the link.
// Accessibility: each state has its own heading that receives focus on arrival, errors are
// role="alert", password fields are labelled with show/hide toggles, match status is announced.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, LoaderCircle, Mail, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenResetPasswordProps = {
  /** Minimum length of the new password. */
  minLength?: number;
  /** Seconds before the link can be re-sent. */
  cooldown?: number;
  className?: string;
};

type Step = "request" | "sent" | "new" | "done";
const ORDER: Step[] = ["request", "sent", "new", "done"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INPUT =
  "h-11 w-full rounded-xl border bg-card px-3.5 text-[15px] shadow-card outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive";
const PRIMARY =
  "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-medium text-primary-foreground shadow-card transition-[filter] hover:brightness-110 disabled:cursor-wait disabled:opacity-80 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Illustration: an envelope, a key and a padlock that change with the step. */
function Art({ step }: { step: Step }) {
  return (
    <svg viewBox="0 0 160 120" className="mx-auto h-28 w-auto" aria-hidden fill="none">
      <ellipse cx="80" cy="108" rx="48" ry="6" fill="var(--muted)" />
      <AnimatePresence mode="wait" initial={false}>
        {step === "request" && (
          <motion.g key="r" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, y: -20 }} transition={{ type: "spring", stiffness: 260, damping: 22 }}>
            <rect x="34" y="34" width="92" height="62" rx="10" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
            <path d="m38 42 42 30 42-30" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="122" cy="36" r="13" fill="var(--primary)" />
            <path d="M122 30v7M122 41v.5" stroke="var(--primary-foreground)" strokeWidth="2.6" strokeLinecap="round" />
          </motion.g>
        )}
        {step === "sent" && (
          <motion.g key="s" initial={{ opacity: 0, x: -50, y: 20, rotate: -12 }} animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 200, damping: 18 }}>
            <motion.g animate={{ y: [0, -4, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
              <rect x="34" y="34" width="92" height="62" rx="10" fill="var(--card)" stroke="var(--primary)" strokeWidth="2.5" />
              <path d="m38 40 42 30 42-30" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="80" cy="70" r="11" fill="var(--success)" />
              <motion.path d="m74.5 70 4 4 7-8" stroke="var(--primary-foreground)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.35, duration: 0.35 }} />
            </motion.g>
          </motion.g>
        )}
        {step === "new" && (
          <motion.g key="n" initial={{ opacity: 0, rotate: -40, scale: 0.7 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: "spring", stiffness: 240, damping: 16 }} style={{ transformOrigin: "80px 60px" }}>
            <circle cx="62" cy="60" r="22" fill="var(--card)" stroke="var(--primary)" strokeWidth="3" />
            <circle cx="62" cy="60" r="8" fill="var(--accent)" stroke="var(--primary)" strokeWidth="2.5" />
            <path d="M84 60h46M112 60v14M124 60v10" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" />
          </motion.g>
        )}
        {step === "done" && (
          <motion.g key="d" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 15 }} style={{ transformOrigin: "80px 64px" }}>
            <motion.path d="M60 56V46a20 20 0 0 1 40 0v10" stroke="var(--success)" strokeWidth="5" strokeLinecap="round" initial={{ y: -12 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 400, damping: 12, delay: 0.15 }} />
            <rect x="50" y="56" width="60" height="42" rx="10" fill="var(--success)" />
            <circle cx="80" cy="74" r="5" fill="var(--primary-foreground)" />
            <path d="M80 78v9" stroke="var(--primary-foreground)" strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  );
}

function PasswordField({ id, label, value, onChange, error, hint, autoComplete }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} className={cn(INPUT, "pe-11")} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show} className="absolute end-1 top-1 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p key="e" id={`${id}-err`} role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden pt-1.5 text-[13px] text-destructive">{error}</motion.p>
        ) : hint ? (
          <motion.p key="h" id={`${id}-hint`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-1.5 text-[13px] text-muted-foreground">{hint}</motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function ScreenResetPassword({ minLength = 8, cooldown = 20, className }: ScreenResetPasswordProps) {
  const uid = useId();
  const [step, setStep] = useState<Step>("request");
  const [dir, setDir] = useState(1);
  const [email, setEmail] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  useEffect(() => { if (left > 0) { const t = window.setTimeout(() => setLeft((s) => s - 1), 1000); return () => window.clearTimeout(t); } }, [left]);
  // Move focus to the new heading so screen-reader and keyboard users land on the new state.
  useEffect(() => { if (step !== "request") heading.current?.focus({ preventScroll: true }); }, [step]);

  const go = (to: Step) => {
    const rtl = root.current ? getComputedStyle(root.current).direction === "rtl" : false;
    setDir((ORDER.indexOf(to) >= ORDER.indexOf(step) ? 1 : -1) * (rtl ? -1 : 1));
    setStep(to);
  };
  const fake = (to: Step, ms = 1100, after?: () => void) => {
    setBusy(true);
    timers.current.push(window.setTimeout(() => { setBusy(false); after?.(); go(to); }, ms));
  };

  const request = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!EMAIL_RE.test(email.trim())) return setEmailErr(email.trim() ? "That doesn’t look like an email address." : "Enter the email you signed up with.");
    setEmailErr("");
    fake("sent", 1100, () => setLeft(cooldown));
  };

  const pwOk = pw.length >= minLength && /\d/.test(pw) && /[a-zA-Z]/.test(pw);
  const matches = pw === pw2;
  const save = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!pwOk || !matches || busy) return;
    fake("done", 1000);
  };
  const reset = () => { setEmail(""); setPw(""); setPw2(""); setTried(false); setLeft(0); go("request"); };

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d * 36 }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: d * -36 }),
  };

  const h1 = "text-2xl font-semibold tracking-tight outline-none";
  const sub = "mt-2 text-[15px] text-muted-foreground";
  const stepIndex = ORDER.indexOf(step);

  return (
    <div ref={root} className={cn("relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="flex items-center justify-between px-5 pt-5 @md:px-8">
        <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight"><span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground"><KeyRound className="size-4" /></span>Lumen</span>
        <a href="#signin" onClick={(e) => e.preventDefault()} className="flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><ArrowLeft className="size-4 rtl:-scale-x-100" /> Back to sign in</a>
      </header>

      <main className="flex flex-1 items-center justify-center overflow-auto px-5 py-8">
        <div className="w-full max-w-[26rem] @md:rounded-3xl @md:border @md:bg-card @md:p-9 @md:shadow-raised">
          <Art step={step} />
          <ol aria-label="Progress" className="mx-auto mt-4 flex w-40 gap-1.5">
            {["Request", "Email", "New password"].map((label, i) => (
              <li key={label} aria-current={i === Math.min(stepIndex, 2) ? "step" : undefined} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <span className="sr-only">{label}</span>
                <motion.span className="block h-full origin-left rounded-full bg-primary rtl:origin-right" initial={false} animate={{ scaleX: stepIndex > i || step === "done" ? 1 : stepIndex === i ? 0.5 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} />
              </li>
            ))}
          </ol>

          <div className="relative mt-7 overflow-hidden px-1 pb-1 -mx-1">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.div key={step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ type: "spring", stiffness: 380, damping: 34 }} className="rtl:[&]:scale-x-100">
                {step === "request" && (
                  <form noValidate onSubmit={request}>
                    <h1 ref={heading} tabIndex={-1} className={h1}>Forgot your password?</h1>
                    <p className={sub}>No problem. Enter your email and we’ll send you a link to reset it.</p>
                    <div className="mt-6">
                      <label htmlFor={`${uid}-email`} className="mb-1.5 block text-sm font-medium">Email</label>
                      <input id={`${uid}-email`} type="email" inputMode="email" autoComplete="email" placeholder="ava@northwind.co" value={email} onChange={(e) => { setEmail(e.target.value); if (emailErr) setEmailErr(""); }} aria-invalid={!!emailErr} aria-describedby={emailErr ? `${uid}-email-err` : undefined} className={INPUT} />
                      <AnimatePresence initial={false}>{emailErr && <motion.p id={`${uid}-email-err`} role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden pt-1.5 text-[13px] text-destructive">{emailErr}</motion.p>}</AnimatePresence>
                    </div>
                    <motion.button type="submit" whileTap={{ scale: 0.98 }} disabled={busy} className={cn(PRIMARY, "mt-5")}>
                      {busy ? <><LoaderCircle className="size-[18px] motion-safe:animate-spin" /> Sending…</> : <><Mail className="size-[18px]" /> Send reset link</>}
                    </motion.button>
                  </form>
                )}

                {step === "sent" && (
                  <div>
                    <h1 ref={heading} tabIndex={-1} className={h1}>Check your email</h1>
                    <p className={sub}>We sent a reset link to <span className="font-medium text-foreground">{email.trim()}</span>. It works for 30 minutes.</p>
                    <button type="button" onClick={() => go("new")} className={cn(PRIMARY, "mt-6")}>I opened the link (demo) <ArrowRight className="size-[18px] rtl:-scale-x-100" /></button>
                    <div className="mt-4 flex flex-col items-center gap-1 text-sm text-muted-foreground">
                      <span>Nothing in your inbox? Check spam, or</span>
                      <button type="button" disabled={left > 0} onClick={() => setLeft(cooldown)} className="flex h-10 items-center gap-1.5 rounded-lg px-3 font-medium text-primary hover:bg-primary/8 disabled:text-muted-foreground disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                        <RotateCcw className="size-4" />{left > 0 ? <>Resend in <span className="tabular-nums">{left}s</span></> : "Resend email"}
                      </button>
                      <button type="button" onClick={() => go("request")} className="h-9 rounded-lg px-3 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Use a different email</button>
                    </div>
                  </div>
                )}

                {step === "new" && (
                  <form noValidate onSubmit={save}>
                    <h1 ref={heading} tabIndex={-1} className={h1}>Set a new password</h1>
                    <p className={sub}>Choose something you haven’t used before.</p>
                    <div className="mt-6 space-y-4">
                      <PasswordField id={`${uid}-pw`} label="New password" value={pw} onChange={setPw} autoComplete="new-password" hint={`${minLength}+ characters with a letter and a number.`} error={tried && !pwOk ? `Use ${minLength}+ characters with a letter and a number.` : undefined} />
                      <PasswordField id={`${uid}-pw2`} label="Confirm password" value={pw2} onChange={setPw2} autoComplete="new-password" error={(tried || pw2) && !matches ? "Passwords don’t match yet." : undefined} />
                      <p aria-live="polite" className={cn("flex h-5 items-center gap-1.5 text-[13px]", pw2 && matches ? "text-success" : "text-transparent")}><Check className="size-4" strokeWidth={3} /> Passwords match</p>
                    </div>
                    <motion.button type="submit" whileTap={{ scale: 0.98 }} disabled={busy} className={cn(PRIMARY, "mt-3")}>
                      {busy ? <><LoaderCircle className="size-[18px] motion-safe:animate-spin" /> Saving…</> : "Update password"}
                    </motion.button>
                  </form>
                )}

                {step === "done" && (
                  <div role="status">
                    <h1 ref={heading} tabIndex={-1} className={h1}>Password updated</h1>
                    <p className={sub}>You’re signed out everywhere else. Use your new password next time you sign in.</p>
                    <button type="button" className={cn(PRIMARY, "mt-6")}>Continue to sign in <ArrowRight className="size-[18px] rtl:-scale-x-100" /></button>
                    <button type="button" onClick={reset} className="mx-auto mt-3 flex h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Replay demo</button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
