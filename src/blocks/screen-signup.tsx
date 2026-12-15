// Sign-up screen: full name, work email, password with a live strength meter and rule
// checklist, a terms checkbox and a plan preference. The meter fills four springy
// segments as the password improves; each rule ticks off as it is met. Submitting with
// problems shakes the form and focuses the first one; a valid form runs a fake request and
// lands on a success state. The benefits panel appears from the desktop width up (container
// queries only). Accessibility: labels, aria-invalid/aria-describedby, the strength meter has
// an accessible text value and a polite live region announces it, terms is a real checkbox.

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { ArrowRight, Check, Eye, EyeOff, LoaderCircle, PartyPopper, ShieldCheck, Users, Zap } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenSignupProps = {
  brand?: string;
  /** Minimum password length. */
  minLength?: number;
  /** Show the benefits panel when the frame is wide enough. */
  showAside?: boolean;
  className?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INPUT =
  "h-11 w-full rounded-xl border bg-card px-3.5 text-[15px] shadow-card outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/25";
const LEVELS = [
  { label: "Too weak", tone: "bg-destructive", text: "text-destructive" },
  { label: "Weak", tone: "bg-destructive", text: "text-destructive" },
  { label: "Fair", tone: "bg-warning", text: "text-warning" },
  { label: "Good", tone: "bg-success", text: "text-success" },
  { label: "Strong", tone: "bg-success", text: "text-success" },
] as const;
const PLANS = [
  { id: "solo", name: "Solo", note: "Free forever" },
  { id: "team", name: "Team", note: "14-day trial" },
] as const;

function Err({ id, children }: { id: string; children: string }) {
  return (
    <motion.p id={id} role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden pt-1.5 text-[13px] text-destructive">
      {children}
    </motion.p>
  );
}

export function ScreenSignup({ brand = "Lumen", minLength = 8, showAside = true, className }: ScreenSignupProps) {
  const uid = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [plan, setPlan] = useState<(typeof PLANS)[number]["id"]>("team");
  const [terms, setTerms] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const shake = useAnimationControls();
  const refs = { name: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), pw: useRef<HTMLInputElement>(null), terms: useRef<HTMLInputElement>(null) };
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const rules = useMemo(
    () => [
      { id: "len", label: `${minLength}+ characters`, ok: pw.length >= minLength },
      { id: "case", label: "Upper and lower case", ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
      { id: "num", label: "A number", ok: /\d/.test(pw) },
      { id: "sym", label: "A symbol", ok: /[^A-Za-z0-9]/.test(pw) },
    ],
    [pw, minLength],
  );
  const score = pw ? rules.filter((r) => r.ok).length : 0;
  const level = LEVELS[score];

  const errors = {
    name: name.trim().length < 2 ? "Tell us your name." : "",
    email: !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : "",
    pw: pw.length < minLength ? `Use at least ${minLength} characters.` : score < 3 ? "Add more variety to make it stronger." : "",
    terms: terms ? "" : "Accept the terms to continue.",
  };
  const shown = (k: keyof typeof errors) => (touched[k] ? errors[k] : "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setTouched({ name: true, email: true, pw: true, terms: true });
    const first = (["name", "email", "pw", "terms"] as const).find((k) => errors[k]);
    if (first) {
      void shake.start({ x: [0, -9, 9, -6, 6, -3, 0], transition: { duration: 0.42 } });
      refs[first].current?.focus();
      return;
    }
    setLoading(true);
    timer.current = window.setTimeout(() => {
      setLoading(false);
      setDone(true);
    }, 1500);
  };

  const field = (k: "name" | "email") => ({
    "aria-invalid": !!shown(k),
    "aria-describedby": shown(k) ? `${uid}-${k}-err` : undefined,
    onBlur: () => setTouched((t) => ({ ...t, [k]: true })),
    className: INPUT,
  });

  return (
    <div className={cn("flex h-full w-full overflow-hidden bg-background text-foreground", className)}>
      <main className="flex min-w-0 flex-1 flex-col overflow-auto">
        <header className="flex items-center justify-between px-5 pt-5 @md:px-8 @4xl:px-12 @4xl:pt-8">
          <div className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Zap className="size-4" /></span>
            {brand}
          </div>
          <p className="text-sm text-muted-foreground">
            Have an account?{" "}
            <a href="#signin" onClick={(e) => e.preventDefault()} className="rounded font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Sign in</a>
          </p>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 py-8 @md:px-8">
          <motion.div animate={shake} className="w-full max-w-[26rem]">
            <AnimatePresence mode="wait" initial={false}>
              {done ? (
                <motion.div key="done" role="status" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 280, damping: 24 }} className="text-center">
                  <motion.div initial={{ scale: 0.3, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 360, damping: 14 }} className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <PartyPopper className="size-8" />
                  </motion.div>
                  <h1 className="mt-6 text-2xl font-semibold tracking-tight">You’re in, {name.trim().split(" ")[0]}!</h1>
                  <p className="mt-2 text-[15px] text-muted-foreground">We’ve sent a confirmation to <span className="font-medium text-foreground">{email.trim()}</span>. Your {plan === "team" ? "Team trial" : "Solo workspace"} is ready.</p>
                  <button type="button" onClick={() => { setDone(false); setName(""); setEmail(""); setPw(""); setTerms(false); setTouched({}); }} className="mt-6 h-10 rounded-xl border bg-card px-4 text-sm font-medium shadow-card transition-transform hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Start over</button>
                </motion.div>
              ) : (
                <motion.form key="form" noValidate onSubmit={submit} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 28 }}>
                  <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Create your account</h1>
                  <p className="mt-1.5 text-[15px] text-muted-foreground">Start free. No credit card needed.</p>

                  <div className="mt-6 space-y-4">
                    <div>
                      <label htmlFor={`${uid}-name`} className="mb-1.5 block text-sm font-medium">Full name</label>
                      <input ref={refs.name} id={`${uid}-name`} autoComplete="name" placeholder="Ava Thompson" value={name} onChange={(e) => setName(e.target.value)} {...field("name")} />
                      <AnimatePresence initial={false}>{shown("name") && <Err id={`${uid}-name-err`}>{errors.name}</Err>}</AnimatePresence>
                    </div>
                    <div>
                      <label htmlFor={`${uid}-email`} className="mb-1.5 block text-sm font-medium">Work email</label>
                      <input ref={refs.email} id={`${uid}-email`} type="email" inputMode="email" autoComplete="email" placeholder="ava@northwind.co" value={email} onChange={(e) => setEmail(e.target.value)} {...field("email")} />
                      <AnimatePresence initial={false}>{shown("email") && <Err id={`${uid}-email-err`}>{errors.email}</Err>}</AnimatePresence>
                    </div>
                    <div>
                      <label htmlFor={`${uid}-pw`} className="mb-1.5 block text-sm font-medium">Password</label>
                      <div className="relative">
                        <input
                          ref={refs.pw}
                          id={`${uid}-pw`}
                          type={show ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Create a strong password"
                          value={pw}
                          onChange={(e) => setPw(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
                          aria-invalid={!!shown("pw")}
                          aria-describedby={`${uid}-meter${shown("pw") ? ` ${uid}-pw-err` : ""}`}
                          className={cn(INPUT, "pe-11")}
                        />
                        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute end-1 top-1 flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                          {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                        </button>
                      </div>
                      <AnimatePresence initial={false}>{shown("pw") && <Err id={`${uid}-pw-err`}>{errors.pw}</Err>}</AnimatePresence>

                      <div id={`${uid}-meter`} role="meter" aria-label="Password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={score} aria-valuetext={pw ? level.label : "Empty"} className="mt-3">
                        <div className="flex gap-1.5">
                          {[0, 1, 2, 3].map((i) => (
                            <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <motion.span
                                className={cn("block h-full origin-left rounded-full rtl:origin-right", level.tone)}
                                initial={false}
                                animate={{ scaleX: i < score ? 1 : 0 }}
                                transition={{ type: "spring", stiffness: 420, damping: 28, delay: i < score ? i * 0.04 : 0 }}
                              />
                            </span>
                          ))}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span aria-live="polite" className={cn("font-medium transition-colors", pw ? level.text : "text-muted-foreground")}>{pw ? level.label : "Strength"}</span>
                          <span className="text-muted-foreground tabular-nums">{score}/4 checks</span>
                        </div>
                        <ul className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-1.5 @md:grid-cols-2">
                          {rules.map((r) => (
                            <li key={r.id} className={cn("flex items-center gap-2 text-[13px] transition-colors", r.ok ? "text-foreground" : "text-muted-foreground")}>
                              <span className={cn("flex size-4 items-center justify-center rounded-full border transition-colors", r.ok ? "border-success bg-success text-primary-foreground" : "bg-card")}>
                                <motion.span initial={false} animate={{ scale: r.ok ? 1 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 20 }} className="flex"><Check className="size-3" strokeWidth={3.2} /></motion.span>
                              </span>
                              {r.label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <fieldset>
                      <legend className="mb-1.5 text-sm font-medium">Starting plan</legend>
                      <div role="radiogroup" className="relative grid grid-cols-2 gap-2.5">
                        {PLANS.map((p) => (
                          <label key={p.id} className={cn("relative flex h-14 cursor-pointer flex-col justify-center rounded-xl border bg-card px-3.5 shadow-card transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", plan === p.id ? "border-primary" : "hover:bg-muted/60")}>
                            <input type="radio" name={`${uid}-plan`} value={p.id} checked={plan === p.id} onChange={() => setPlan(p.id)} className="sr-only" />
                            {plan === p.id && <motion.span layoutId={`${uid}-plan-ring`} className="absolute inset-0 rounded-xl bg-primary/8 ring-1 ring-primary" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                            <span className="relative text-sm font-medium">{p.name}</span>
                            <span className="relative text-xs text-muted-foreground">{p.note}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    <div>
                      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-foreground">
                        <input ref={refs.terms} type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} onBlur={() => setTouched((t) => ({ ...t, terms: true }))} aria-invalid={!!shown("terms")} aria-describedby={shown("terms") ? `${uid}-terms-err` : undefined} className="peer sr-only" />
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border bg-card text-primary-foreground transition-colors peer-checked:border-primary peer-checked:bg-primary peer-aria-[invalid=true]:border-destructive peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50">
                          <Check className={cn("size-3.5 transition-transform", terms ? "scale-100" : "scale-0")} strokeWidth={3} />
                        </span>
                        <span>I agree to the <a href="#terms" onClick={(e) => e.preventDefault()} className="font-medium text-foreground underline-offset-4 hover:underline">Terms of Service</a> and <a href="#privacy" onClick={(e) => e.preventDefault()} className="font-medium text-foreground underline-offset-4 hover:underline">Privacy Policy</a>.</span>
                      </label>
                      <AnimatePresence initial={false}>{shown("terms") && <Err id={`${uid}-terms-err`}>{errors.terms}</Err>}</AnimatePresence>
                    </div>
                  </div>

                  <motion.button type="submit" whileTap={{ scale: 0.98 }} disabled={loading} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-medium text-primary-foreground shadow-card transition-[filter] hover:brightness-110 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    {loading ? <><LoaderCircle className="size-[18px] motion-safe:animate-spin" /> Creating account…</> : <>Create account <ArrowRight className="size-[18px] rtl:-scale-x-100" /></>}
                  </motion.button>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </main>

      {showAside && (
        <aside aria-label="Why teams choose us" className="relative hidden w-[42%] max-w-[34rem] shrink-0 flex-col justify-center gap-6 overflow-hidden border-s bg-muted/60 p-12 @4xl:flex">
          <svg aria-hidden className="absolute inset-0 size-full opacity-60" preserveAspectRatio="none">
            <defs><pattern id="su-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="var(--border)" /></pattern></defs>
            <rect width="100%" height="100%" fill="url(#su-dots)" />
          </svg>
          <div className="relative">
            <h2 className="text-2xl font-semibold tracking-tight">Everything your team needs, in one calm place.</h2>
            <p className="mt-2 text-[15px] text-muted-foreground">Set up in under three minutes.</p>
          </div>
          <ul className="relative space-y-3">
            {[
              { icon: Zap, title: "Fast by default", body: "Pages open in under 100ms, offline included." },
              { icon: Users, title: "Built for teams", body: "Roles, comments and approvals out of the box." },
              { icon: ShieldCheck, title: "Secure from day one", body: "SSO, audit logs and encryption at rest." },
            ].map((b, i) => (
              <motion.li key={b.title} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.15 + i * 0.1 }} className="flex gap-3.5 rounded-2xl border bg-card p-4 shadow-card rtl:[&]:translate-x-0">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><b.icon className="size-5" /></span>
                <span>
                  <span className="block text-sm font-semibold">{b.title}</span>
                  <span className="mt-0.5 block text-[13px] text-muted-foreground">{b.body}</span>
                </span>
              </motion.li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
