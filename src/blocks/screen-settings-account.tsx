// Account settings screen: a settings menu (left column on tablet and desktop, a scrolling pill
// row on phones) with four panels: Profile (avatar colour, name, email, bio with a live counter,
// dirty-aware Save), Password (show/hide, strength meter, validation), Sessions (revoke a device or
// every other one) and a Danger zone whose delete dialog only unlocks when you type the phrase.
//
// Press is the gesture: save, revoke, toggle, confirm. The dialog is a real modal: focus moves in,
// Tab is trapped, Escape closes it and focus returns to the button that opened it. Errors are
// announced with aria-invalid and aria-describedby; toasts are a polite live region. Layout uses
// container queries only (@3xl, @5xl); touch targets are 40px or more.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Eye,
  EyeOff,
  Laptop,
  LoaderCircle,
  LogOut,
  Monitor,
  ShieldCheck,
  Smartphone,
  Trash,
  TriangleExclamationPoint,
  User,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenSettingsAccountProps = {
  /** Phrase the user must type to unlock account deletion. */
  confirmPhrase?: string;
  /** Pretend network delay for saving, in ms. */
  saveDelay?: number;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const INPUT = cn("h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-ring/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/20");

type Panel = "profile" | "password" | "sessions" | "danger";
const PANELS: { key: Panel; label: string; icon: LucideIcon; hint: string }[] = [
  { key: "profile", label: "Profile", icon: User, hint: "Your name, photo and public details" },
  { key: "password", label: "Password", icon: ShieldCheck, hint: "Keep your account protected" },
  { key: "sessions", label: "Sessions", icon: Laptop, hint: "Devices that are signed in" },
  { key: "danger", label: "Danger zone", icon: TriangleExclamationPoint, hint: "Irreversible actions" },
];
const TONES = ["bg-primary/15 text-primary", "bg-success/15 text-success", "bg-warning/25 text-foreground", "bg-destructive/15 text-destructive", "bg-accent text-accent-foreground"];
const TONE_NAMES = ["Indigo", "Green", "Amber", "Red", "Slate"];

type Session = { id: string; device: string; where: string; when: string; icon: LucideIcon; current?: boolean };
const SESSIONS: Session[] = [
  { id: "s1", device: "MacBook Pro · Chrome", where: "Lisbon, Portugal", when: "Active now", icon: Laptop, current: true },
  { id: "s2", device: "iPhone 15 · Safari", where: "Lisbon, Portugal", when: "2 hours ago", icon: Smartphone },
  { id: "s3", device: "Windows PC · Edge", where: "Porto, Portugal", when: "Dec 11, 18:42", icon: Monitor },
  { id: "s4", device: "iPad Air · Safari", where: "Madrid, Spain", when: "Nov 29, 09:15", icon: Smartphone },
];

function Field({ label, error, hint, children, htmlFor, right }: { label: string; error?: string; hint?: string; children: ReactNode; htmlFor: string; right?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
        {right}
      </div>
      {children}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p key="e" id={`${htmlFor}-msg`} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-xs text-destructive">{error}</motion.p>
        ) : hint ? (
          <p key="h" id={`${htmlFor}-msg`} className="text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", FOCUS, checked ? "bg-primary" : "bg-input")}>
      <motion.span layout transition={SPRING} className={cn("absolute top-1 size-5 rounded-full bg-background shadow-card", checked ? "end-1" : "start-1")} />
    </button>
  );
}

function PrimaryButton({ children, loading, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button {...p} disabled={p.disabled || loading} className={cn("flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card transition-[transform,opacity] active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100", FOCUS, p.className)}>
      {loading && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

function Dialog({ open, onClose, title, description, children }: { open: boolean; onClose: () => void; title: string; description: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const first = ref.current?.querySelector<HTMLElement>("input,button");
    first?.focus();
    return () => (opener.current as HTMLElement | null)?.focus?.();
  }, [open]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    } else if (e.key === "Tab" && ref.current) {
      const f = [...ref.current.querySelectorAll<HTMLElement>("input,button:not([disabled])")];
      if (!f.length) return;
      const a = document.activeElement;
      if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-30 flex items-end justify-center p-0 @md:items-center @md:p-4" onKeyDown={onKey}>
          <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-foreground/40 backdrop-blur-[2px]" />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`} initial={{ opacity: 0, y: 32, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.98 }} transition={SPRING} className="relative w-full max-w-md rounded-t-3xl border bg-popover p-5 shadow-raised @md:rounded-2xl">
            <h2 id={`${id}-t`} className="text-base font-semibold">{title}</h2>
            <p id={`${id}-d`} className="mt-1 text-sm text-muted-foreground">{description}</p>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

export function ScreenSettingsAccount({ confirmPhrase = "delete my account", saveDelay = 900, className }: ScreenSettingsAccountProps) {
  const [panel, setPanel] = useState<Panel>("profile");
  const [saved, setSaved] = useState({ name: "Maya Chen", email: "maya@acme.studio", bio: "Product designer at Acme. I care about small details and fast interfaces.", tone: 0 });
  const [form, setForm] = useState(saved);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const [pw, setPw] = useState({ cur: "", next: "", confirm: "" });
  const [show, setShow] = useState({ cur: false, next: false });
  const [pwTry, setPwTry] = useState(false);
  const [twoFA, setTwoFA] = useState(true);
  const [sessions, setSessions] = useState(SESSIONS);
  const [askRevoke, setAskRevoke] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  const [phrase, setPhrase] = useState("");

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const dirty = form.name !== saved.name || form.email !== saved.email || form.bio !== saved.bio || form.tone !== saved.tone;
  const nameErr = !form.name.trim() ? "Enter your name." : "";
  const emailErr = !emailOk(form.email) ? "Enter a valid email address." : "";
  const save = () => {
    setSubmitted(true);
    if (nameErr || emailErr) return;
    setSaving(true);
    timer.current = window.setTimeout(() => { setSaving(false); setSaved(form); setSubmitted(false); setToast("Profile saved"); }, saveDelay);
  };

  const score = [pw.next.length >= 8, /[a-z]/.test(pw.next) && /[A-Z]/.test(pw.next), /\d/.test(pw.next), /[^A-Za-z0-9]/.test(pw.next)].filter(Boolean).length;
  const pwErrs = {
    cur: !pw.cur ? "Enter your current password." : "",
    next: pw.next.length < 8 ? "Use at least 8 characters." : pw.next === pw.cur ? "Choose a password you haven't used." : "",
    confirm: pw.confirm !== pw.next ? "Passwords don't match." : "",
  };
  const updatePw = () => {
    setPwTry(true);
    if (pwErrs.cur || pwErrs.next || pwErrs.confirm) return;
    setPw({ cur: "", next: "", confirm: "" });
    setPwTry(false);
    setToast("Password updated");
  };

  const idp = useId();
  const delBtn = useRef<HTMLButtonElement>(null);
  const strengthLabel = ["Too weak", "Weak", "Okay", "Good", "Strong"][pw.next ? score : 0];

  return (
    <div className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground @3xl:flex-row", className)}>
      <aside className="shrink-0 border-b bg-card @3xl:w-60 @3xl:border-b-0 @3xl:border-e @3xl:p-4">
        <div className="px-4 pb-1 pt-4 @3xl:px-2 @3xl:pb-4 @3xl:pt-1">
          <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
          <p className="hidden text-xs text-muted-foreground @3xl:block">Manage your account</p>
        </div>
        <nav aria-label="Settings" className="flex gap-1 overflow-x-auto px-3 pb-3 pt-2 @3xl:flex-col @3xl:overflow-visible @3xl:p-0">
          {PANELS.map(({ key, label, icon: Icon }) => {
            const on = panel === key;
            return (
              <button key={key} type="button" onClick={() => setPanel(key)} aria-current={on ? "page" : undefined} className={cn("relative flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors @3xl:w-full", FOCUS, on ? "text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground", key === "danger" && !on && "@3xl:mt-3")}>
                {on && <motion.span layoutId="acct-nav" transition={SPRING} className="absolute inset-0 rounded-xl bg-muted" />}
                <Icon className={cn("relative size-4", key === "danger" && "text-destructive")} aria-hidden />
                <span className="relative whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="min-h-0 flex-1 overflow-auto p-4 @3xl:p-8">
        <div className="mx-auto max-w-2xl">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={panel} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <h2 className="text-base font-semibold @3xl:text-lg">{PANELS.find((p) => p.key === panel)?.label}</h2>
              <p className="mb-5 text-sm text-muted-foreground">{PANELS.find((p) => p.key === panel)?.hint}</p>

              {panel === "profile" && (
                <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }} className="flex flex-col gap-5 rounded-2xl border bg-card p-4 shadow-card @3xl:p-6">
                  <div className="flex items-center gap-4">
                    <motion.span key={form.tone} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={SPRING} className={cn("flex size-16 shrink-0 items-center justify-center rounded-full text-xl font-semibold", TONES[form.tone])}>
                      {form.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?"}
                    </motion.span>
                    <div role="radiogroup" aria-label="Avatar colour" className="flex flex-wrap gap-2">
                      {TONES.map((t, i) => (
                        <button key={t} type="button" role="radio" aria-checked={form.tone === i} aria-label={TONE_NAMES[i]} onClick={() => setForm({ ...form, tone: i })} className={cn("relative flex size-10 items-center justify-center rounded-full transition-transform active:scale-90", FOCUS, t)}>
                          {form.tone === i && <motion.span layoutId="acct-tone" transition={SPRING} className="absolute -inset-0.5 rounded-full ring-2 ring-primary" />}
                          {form.tone === i && <Check className="relative size-4" aria-hidden />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-4 @3xl:grid-cols-2">
                    <Field label="Full name" htmlFor={`${idp}-n`} error={submitted ? nameErr : ""}>
                      <input id={`${idp}-n`} className={INPUT} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={submitted && !!nameErr} aria-describedby={`${idp}-n-msg`} autoComplete="name" />
                    </Field>
                    <Field label="Email" htmlFor={`${idp}-e`} error={submitted ? emailErr : ""}>
                      <input id={`${idp}-e`} type="email" className={INPUT} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-invalid={submitted && !!emailErr} aria-describedby={`${idp}-e-msg`} autoComplete="email" />
                    </Field>
                  </div>
                  <Field label="Bio" htmlFor={`${idp}-b`} right={<span className={cn("text-xs tabular-nums", form.bio.length > 140 ? "text-warning" : "text-muted-foreground")}>{form.bio.length}/160</span>}>
                    <textarea id={`${idp}-b`} rows={3} maxLength={160} className={cn(INPUT, "h-auto resize-none py-2.5")} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
                  </Field>
                  <div className="flex items-center justify-end gap-2 border-t pt-4">
                    <button type="button" disabled={!dirty || saving} onClick={() => { setForm(saved); setSubmitted(false); }} className={cn("h-11 rounded-xl px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-40", FOCUS)}>Discard</button>
                    <PrimaryButton type="submit" disabled={!dirty} loading={saving}>{saving ? "Saving" : "Save changes"}</PrimaryButton>
                  </div>
                </form>
              )}

              {panel === "password" && (
                <form noValidate onSubmit={(e) => { e.preventDefault(); updatePw(); }} className="flex flex-col gap-5">
                  <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card @3xl:p-6">
                    {(["cur", "next"] as const).map((k) => (
                      <Field key={k} label={k === "cur" ? "Current password" : "New password"} htmlFor={`${idp}-${k}`} error={pwTry ? pwErrs[k] : ""} hint={k === "next" ? "At least 8 characters. Mix cases, digits and symbols." : undefined}>
                        <div className="relative">
                          <input id={`${idp}-${k}`} type={show[k] ? "text" : "password"} className={cn(INPUT, "pe-12")} value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} aria-invalid={pwTry && !!pwErrs[k]} aria-describedby={`${idp}-${k}-msg`} autoComplete={k === "cur" ? "current-password" : "new-password"} />
                          <button type="button" aria-label={show[k] ? "Hide password" : "Show password"} aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })} className={cn("absolute end-1 top-1 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted", FOCUS)}>
                            {show[k] ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                          </button>
                        </div>
                        {k === "next" && (
                          <div className="mt-1" aria-live="polite">
                            <div className="flex gap-1" aria-hidden>{[0, 1, 2, 3].map((i) => <motion.span key={i} animate={{ opacity: pw.next && i < score ? 1 : 0.25 }} className={cn("h-1.5 flex-1 rounded-full", score <= 1 ? "bg-destructive" : score === 2 ? "bg-warning" : "bg-success")} />)}</div>
                            <p className="mt-1 text-xs text-muted-foreground">Strength: {strengthLabel}</p>
                          </div>
                        )}
                      </Field>
                    ))}
                    <Field label="Confirm new password" htmlFor={`${idp}-c`} error={pwTry ? pwErrs.confirm : ""}>
                      <input id={`${idp}-c`} type="password" className={INPUT} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} aria-invalid={pwTry && !!pwErrs.confirm} aria-describedby={`${idp}-c-msg`} autoComplete="new-password" />
                    </Field>
                    <div className="flex justify-end border-t pt-4"><PrimaryButton type="submit">Update password</PrimaryButton></div>
                  </div>
                  <div className="flex items-center gap-4 rounded-2xl border bg-card p-4 shadow-card">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success/12 text-success"><ShieldCheck className="size-5" aria-hidden /></span>
                    <div className="min-w-0 flex-1"><p className="text-sm font-medium">Two-factor authentication</p><p className="text-xs text-muted-foreground">{twoFA ? "Codes from your authenticator app are required at sign in." : "Add a second step to protect your account."}</p></div>
                    <Switch checked={twoFA} onChange={(v) => { setTwoFA(v); setToast(v ? "Two-factor turned on" : "Two-factor turned off"); }} label="Two-factor authentication" />
                  </div>
                </form>
              )}

              {panel === "sessions" && (
                <div className="flex flex-col gap-3">
                  <ul className="overflow-hidden rounded-2xl border bg-card shadow-card">
                    <AnimatePresence initial={false}>
                      {sessions.map((s) => (
                        <motion.li key={s.id} layout exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden border-t first:border-t-0">
                          <div className="flex items-center gap-3 p-3.5 @3xl:p-4">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><s.icon className="size-5" aria-hidden /></span>
                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-2 truncate text-sm font-medium">{s.device}{s.current && <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-semibold text-success">This device</span>}</p>
                              <p className="truncate text-xs text-muted-foreground">{s.where} · {s.when}</p>
                            </div>
                            {!s.current && (askRevoke === s.id ? (
                              <div className="flex gap-1">
                                <button type="button" onClick={() => setAskRevoke(null)} className={cn("h-10 rounded-lg px-3 text-xs font-medium hover:bg-muted", FOCUS)}>Cancel</button>
                                <button type="button" onClick={() => { setSessions((a) => a.filter((x) => x.id !== s.id)); setAskRevoke(null); setToast("Session revoked"); }} className={cn("h-10 rounded-lg bg-destructive px-3 text-xs font-medium text-primary-foreground active:scale-95", FOCUS)}>Revoke</button>
                              </div>
                            ) : (
                              <button type="button" onClick={() => setAskRevoke(s.id)} aria-label={`Revoke ${s.device}`} className={cn("flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors hover:bg-muted active:scale-95", FOCUS)}><LogOut className="size-3.5" aria-hidden />Sign out</button>
                            ))}
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                  <button type="button" disabled={sessions.length < 2} onClick={() => { setSessions((a) => a.filter((x) => x.current)); setToast("Signed out of all other devices"); }} className={cn("h-11 self-start rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-40", FOCUS)}>Sign out of all other devices</button>
                </div>
              )}

              {panel === "danger" && (
                <div className="rounded-2xl border border-destructive/40 bg-card p-4 shadow-card @3xl:p-6">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/12 text-destructive"><Trash className="size-5" aria-hidden /></span>
                    <div>
                      <p className="text-sm font-semibold">Delete account</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">Permanently remove your profile, projects and billing history. This can't be undone.</p>
                    </div>
                  </div>
                  <button ref={delBtn} type="button" onClick={() => { setPhrase(""); setDel(true); }} className={cn("mt-4 flex h-11 items-center gap-2 rounded-xl border border-destructive/50 px-4 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 active:scale-[0.97]", FOCUS)}><Trash className="size-4" aria-hidden />Delete my account</button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <Dialog open={del} onClose={() => setDel(false)} title="Delete your account?" description={`Type "${confirmPhrase}" to confirm. All of your data will be erased.`}>
        <input aria-label="Confirmation phrase" value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder={confirmPhrase} autoComplete="off" spellCheck={false} className={cn(INPUT, "mt-4")} onKeyDown={(e) => { if (e.key === "Enter" && phrase === confirmPhrase) { setDel(false); setToast("Account scheduled for deletion"); } }} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => setDel(false)} className={cn("h-11 rounded-xl px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Cancel</button>
          <button type="button" disabled={phrase !== confirmPhrase} onClick={() => { setDel(false); setToast("Account scheduled for deletion"); }} className={cn("h-11 rounded-xl bg-destructive px-4 text-sm font-medium text-primary-foreground transition-[opacity,transform] active:scale-[0.97] disabled:opacity-40", FOCUS)}>Delete forever</button>
        </div>
      </Dialog>

      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-5 z-40 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.p key={toast} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="flex items-center gap-2 rounded-xl border bg-popover px-4 py-2.5 text-sm font-medium shadow-raised">
              <Check className="size-4 text-success" aria-hidden />{toast}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
