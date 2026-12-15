// Sign-in screen: a split layout (form on one side, brand art on the other from the
// desktop width up, form only on a phone). Email + password with show/hide, generic
// "Continue with" buttons, inline validation that shakes the card, and a "magic link"
// mode where the password field folds away and the button changes meaning. Submitting
// shows a spinner, then a success state (or the "check your inbox" state in magic mode).
// Sizing uses container queries only, so it lays itself out for whatever frame hosts it.
// Accessibility: labelled inputs, aria-invalid + aria-describedby on errors, a polite live
// region for status, Enter submits, focus returns to the first invalid field.

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { ArrowRight, Check, Eye, EyeOff, GitBranch, LoaderCircle, Mail, MailCheck, Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenSigninProps = {
  /** Product name shown in the header and on the art panel. */
  brand?: string;
  /** Show the brand art panel when the frame is wide enough. */
  showArt?: boolean;
  /** How long the fake request takes, in ms. */
  latency?: number;
  className?: string;
};

type Mode = "password" | "magic";
type Phase = "form" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INPUT =
  "h-11 w-full rounded-xl border bg-card px-3.5 text-[15px] shadow-card outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/25";

function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="7" fill="var(--primary)" />
      <path d="M7 15.5 12 7l5 8.5H7Z" fill="var(--primary-foreground)" opacity=".95" />
      <circle cx="12" cy="16.2" r="1.4" fill="var(--primary)" />
    </svg>
  );
}

function RingGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M12 12h8" />
    </svg>
  );
}

function ErrorText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <motion.p
      id={id}
      role="alert"
      initial={{ opacity: 0, y: -4, height: 0 }}
      animate={{ opacity: 1, y: 0, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden pt-1.5 text-[13px] text-destructive"
    >
      {children}
    </motion.p>
  );
}

/** The decorative side: drifting rings, a quote and three stats. Purely visual. */
function ArtPanel({ brand }: { brand: string }) {
  return (
    <aside aria-hidden className="relative hidden w-[46%] max-w-[36rem] shrink-0 overflow-hidden bg-primary text-primary-foreground @4xl:flex">
      <svg className="absolute inset-0 size-full" viewBox="0 0 560 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="si-glow" cx="30%" cy="20%" r="80%">
            <stop offset="0" stopColor="var(--primary-foreground)" stopOpacity=".28" />
            <stop offset="1" stopColor="var(--primary-foreground)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="800" fill="url(#si-glow)" />
        {[120, 200, 290, 390, 500].map((r, i) => (
          <motion.circle
            key={r}
            cx="420"
            cy="560"
            r={r}
            fill="none"
            stroke="var(--primary-foreground)"
            strokeOpacity={0.22 - i * 0.03}
            strokeWidth="1.2"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: [1, 1.04, 1], opacity: 1 }}
            transition={{ scale: { duration: 7 + i, repeat: Infinity, ease: "easeInOut" }, opacity: { delay: i * 0.12, duration: 0.8 } }}
            style={{ transformOrigin: "420px 560px" }}
          />
        ))}
        {[
          [150, 150, 5],
          [310, 250, 3],
          [90, 330, 4],
          [260, 90, 2.5],
        ].map(([x, y, r], i) => (
          <motion.circle key={i} cx={x} cy={y} r={r} fill="var(--primary-foreground)" animate={{ y: [0, -10, 0], opacity: [0.4, 0.9, 0.4] }} transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 }} />
        ))}
      </svg>
      <div className="relative z-10 flex size-full flex-col justify-between p-12">
        <div className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary-foreground/15 backdrop-blur"><Sparkles className="size-4" /></span>
          {brand}
        </div>
        <figure className="max-w-sm">
          <blockquote className="text-2xl font-medium leading-snug tracking-tight">
            “We replaced three tools and two weekly meetings with {brand}. Shipping got calm.”
          </blockquote>
          <figcaption className="mt-5 flex items-center gap-3 text-sm text-primary-foreground/80">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary-foreground/20 font-semibold text-primary-foreground">MR</span>
            <span>
              <span className="block font-medium text-primary-foreground">Maya Reyes</span>
              VP Engineering, Northwind
            </span>
          </figcaption>
        </figure>
        <dl className="grid grid-cols-3 gap-4 border-t border-primary-foreground/20 pt-6">
          {[
            ["12k+", "teams"],
            ["99.99%", "uptime"],
            ["4.9/5", "rating"],
          ].map(([v, k]) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wider text-primary-foreground/65">{k}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}

export function ScreenSignin({ brand = "Lumen", showArt = true, latency = 1400, className }: ScreenSigninProps) {
  const uid = useId();
  const [mode, setMode] = useState<Mode>("password");
  const [phase, setPhase] = useState<Phase>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);
  const shake = useAnimationControls();
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const emailError = !email.trim() ? "Enter your work email." : !EMAIL_RE.test(email.trim()) ? "That doesn’t look like an email address." : "";
  const passError = mode === "magic" ? "" : !password ? "Enter your password." : password.length < 8 ? "Use at least 8 characters." : "";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setTouched({ email: true, password: true });
    if (emailError || passError) {
      void shake.start({ x: [0, -9, 9, -6, 6, -3, 0], transition: { duration: 0.42 } });
      (emailError ? emailRef : passRef).current?.focus();
      return;
    }
    setLoading(true);
    timer.current = window.setTimeout(() => {
      setLoading(false);
      setPhase("done");
    }, latency);
  };

  const reset = () => {
    setPhase("form");
    setPassword("");
    setTouched({ email: false, password: false });
  };

  const showEmailErr = touched.email && emailError;
  const showPassErr = touched.password && passError;

  return (
    <div className={cn("relative flex h-full w-full overflow-hidden bg-background text-foreground", className)}>
      {showArt && <ArtPanel brand={brand} />}
      <main className="flex min-w-0 flex-1 flex-col overflow-auto">
        <header className="flex items-center justify-between px-5 pt-5 @md:px-8 @4xl:px-12 @4xl:pt-8">
          <div className={cn("flex items-center gap-2.5 text-[15px] font-semibold tracking-tight", showArt && "@4xl:invisible")}>
            <Mark className="size-7" />
            {brand}
          </div>
          <p className="text-sm text-muted-foreground">
            New here?{" "}
            <a href="#create" onClick={(e) => e.preventDefault()} className="rounded font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Create account
            </a>
          </p>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 py-8 @md:px-8">
          <motion.div animate={shake} className="w-full max-w-[24rem]">
            <AnimatePresence mode="wait" initial={false}>
              {phase === "done" ? (
                <motion.div key="done" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26 }} className="text-center" role="status">
                  <motion.div
                    initial={{ scale: 0.4, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16, delay: 0.05 }}
                    className="mx-auto flex size-16 items-center justify-center rounded-full bg-success/15 text-success"
                  >
                    {mode === "magic" ? <MailCheck className="size-8" /> : (
                      <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <motion.path d="M5 12.5 10 17.5 19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.2, duration: 0.45, ease: "easeOut" }} />
                      </svg>
                    )}
                  </motion.div>
                  <h1 className="mt-6 text-2xl font-semibold tracking-tight">{mode === "magic" ? "Check your inbox" : "Welcome back, Ava"}</h1>
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    {mode === "magic" ? <>We sent a sign-in link to <span className="font-medium text-foreground">{email.trim()}</span>. It expires in 10 minutes.</> : "Taking you to your workspace…"}
                  </p>
                  <button type="button" onClick={reset} className="mt-6 h-10 rounded-xl border bg-card px-4 text-sm font-medium shadow-card transition-transform hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    {mode === "magic" ? "Use a different email" : "Sign out and replay"}
                  </button>
                </motion.div>
              ) : (
                <motion.form key="form" noValidate onSubmit={submit} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ type: "spring", stiffness: 300, damping: 28 }} aria-busy={loading}>
                  <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Welcome back</h1>
                  <p className="mt-1.5 text-[15px] text-muted-foreground">Sign in to continue to {brand}.</p>

                  <div className="mt-7 grid grid-cols-1 gap-2.5 @md:grid-cols-2">
                    {[
                      { label: "Google", icon: <RingGlyph /> },
                      { label: "GitHub", icon: <GitBranch className="size-[18px]" /> },
                    ].map((s) => (
                      <button key={s.label} type="button" className="flex h-11 items-center justify-center gap-2.5 rounded-xl border bg-card text-sm font-medium shadow-card transition-[background-color,transform] hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                        {s.icon}
                        <span className="@md:hidden">Continue with {s.label}</span>
                        <span className="hidden @md:inline">{s.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label htmlFor={`${uid}-email`} className="mb-1.5 block text-sm font-medium">Email</label>
                      <input
                        ref={emailRef}
                        id={`${uid}-email`}
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="ava@northwind.co"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                        aria-invalid={!!showEmailErr}
                        aria-describedby={showEmailErr ? `${uid}-email-err` : undefined}
                        className={INPUT}
                      />
                      <AnimatePresence initial={false}>{showEmailErr && <ErrorText id={`${uid}-email-err`}>{emailError}</ErrorText>}</AnimatePresence>
                    </div>

                    <AnimatePresence initial={false}>
                      {mode === "password" && (
                        <motion.div key="pw" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ type: "spring", stiffness: 320, damping: 32 }} className="-mx-1 overflow-hidden px-1">
                          <div className="mb-1.5 flex items-center justify-between">
                            <label htmlFor={`${uid}-pw`} className="text-sm font-medium">Password</label>
                            <a href="#forgot" onClick={(e) => e.preventDefault()} className="rounded text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Forgot?</a>
                          </div>
                          <div className="relative">
                            <input
                              ref={passRef}
                              id={`${uid}-pw`}
                              type={show ? "text" : "password"}
                              autoComplete="current-password"
                              placeholder="At least 8 characters"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                              aria-invalid={!!showPassErr}
                              aria-describedby={showPassErr ? `${uid}-pw-err` : undefined}
                              className={cn(INPUT, "pe-11")}
                            />
                            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute end-1 top-1 flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                              <AnimatePresence mode="wait" initial={false}>
                                <motion.span key={String(show)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.12 }}>
                                  {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                                </motion.span>
                              </AnimatePresence>
                            </button>
                          </div>
                          <AnimatePresence initial={false}>{showPassErr && <ErrorText id={`${uid}-pw-err`}>{passError}</ErrorText>}</AnimatePresence>
                          <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
                            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="peer sr-only" />
                            <span className="flex size-5 items-center justify-center rounded-md border bg-card text-primary-foreground transition-colors peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50">
                              <Check className={cn("size-3.5 transition-transform", remember ? "scale-100" : "scale-0")} strokeWidth={3} />
                            </span>
                            Keep me signed in for 30 days
                          </label>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <motion.button
                    type="submit"
                    layout
                    whileTap={{ scale: 0.98 }}
                    disabled={loading}
                    className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-medium text-primary-foreground shadow-card transition-[filter] hover:brightness-110 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={loading ? "l" : mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.14 }} className="flex items-center gap-2">
                        {loading ? (
                          <><LoaderCircle className="size-[18px] motion-safe:animate-spin" /> {mode === "magic" ? "Sending link…" : "Signing in…"}</>
                        ) : mode === "magic" ? (
                          <><Mail className="size-[18px]" /> Email me a magic link</>
                        ) : (
                          <>Sign in <ArrowRight className="size-[18px] rtl:-scale-x-100" /></>
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => setMode((m) => (m === "password" ? "magic" : "password"))}
                    className="mx-auto mt-4 flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Sparkles className="size-4" />
                    {mode === "password" ? "Use a magic link instead" : "Use a password instead"}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
        <footer className="px-5 pb-5 text-center text-xs text-muted-foreground @md:px-8">
          Protected by two-factor authentication · <a href="#privacy" onClick={(e) => e.preventDefault()} className="underline-offset-4 hover:underline">Privacy</a> · <a href="#terms" onClick={(e) => e.preventDefault()} className="underline-offset-4 hover:underline">Terms</a>
        </footer>
      </main>
    </div>
  );
}
