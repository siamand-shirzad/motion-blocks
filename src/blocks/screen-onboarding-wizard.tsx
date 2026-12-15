// Onboarding wizard: four steps (workspace name, your role, invite teammates, pick a look)
// with a live preview card that updates as you type, choose and pick. Desktop shows a vertical
// progress rail, a form column and the preview; tablet drops the rail for a segmented top bar;
// a phone gets a single column with a compact preview chip and a bottom action bar. Steps slide
// past each other (mirrored in RTL) with spring physics; choices are real radio groups.
// Keyboard: Enter advances when the step is valid, Escape in the invite field clears it;
// each step heading takes focus on arrival. The preview is decorative (aria-hidden) and the
// same information is available in the form itself.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Briefcase, Check, Code, LoaderCircle, Megaphone, Monitor, Moon, Palette, Plus, Rocket, Sun, X, Users } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenOnboardingWizardProps = {
  /** Pre-filled workspace name. */
  defaultName?: string;
  /** Maximum number of invitations. */
  maxInvites?: number;
  className?: string;
};

const STEPS = [
  { id: "workspace", label: "Workspace", hint: "Name your home base" },
  { id: "role", label: "Your role", hint: "Tailor your starting views" },
  { id: "team", label: "Invite team", hint: "Work is better together" },
  { id: "look", label: "Make it yours", hint: "Pick a look" },
] as const;

const ROLES = [
  { id: "founder", label: "Founder", note: "Running the whole thing", icon: Rocket },
  { id: "eng", label: "Engineering", note: "Building and shipping", icon: Code },
  { id: "design", label: "Design", note: "Crafting the experience", icon: Palette },
  { id: "product", label: "Product", note: "Deciding what’s next", icon: Briefcase },
  { id: "marketing", label: "Marketing", note: "Telling the story", icon: Megaphone },
  { id: "other", label: "Something else", note: "We’ll keep it flexible", icon: Users },
] as const;

const ACCENTS = [
  { id: "blue", label: "Blue", v: "var(--chart-1)" },
  { id: "teal", label: "Teal", v: "var(--chart-2)" },
  { id: "amber", label: "Amber", v: "var(--chart-3)" },
  { id: "pink", label: "Pink", v: "var(--chart-4)" },
  { id: "coral", label: "Coral", v: "var(--chart-5)" },
] as const;
const MODES = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "Match system", icon: Monitor },
] as const;

const SUGGESTED = ["noah@northwind.co", "priya@northwind.co", "leo@northwind.co"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INPUT =
  "h-11 w-full rounded-xl border bg-card px-3.5 text-[15px] shadow-card outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive";

const initials = (s: string) => s.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const hue = (s: string) => ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"][[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 5];

type Prefs = { name: string; role: string; invites: string[]; mode: string; accent: string };

/** The live preview: a miniature workspace that reflects every choice. */
function Preview({ prefs, compact }: { prefs: Prefs; compact?: boolean }) {
  const accent = ACCENTS.find((a) => a.id === prefs.accent)!.v;
  const dark = prefs.mode === "dark";
  const role = ROLES.find((r) => r.id === prefs.role);
  const name = prefs.name.trim() || "Your workspace";
  return (
    <div aria-hidden className={cn("overflow-hidden rounded-2xl border bg-background text-foreground shadow-raised transition-colors duration-300", dark && "dark", compact && "shadow-card")} style={{ ["--accent-pick" as string]: accent }}>
      <div className="flex items-center gap-2.5 border-b bg-card px-3.5 py-3">
        <motion.span layout className="flex size-8 items-center justify-center rounded-lg text-xs font-bold text-primary-foreground transition-colors" style={{ background: "var(--accent-pick)" }}>{initials(name)}</motion.span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-[11px] text-muted-foreground" dir="ltr">{slugify(name) || "workspace"}.lumen.app</p>
        </div>
      </div>
      {!compact && (
        <div className="grid grid-cols-[3.5rem_1fr] gap-0">
          <div className="space-y-2 border-e bg-card/60 p-2.5">
            {[0, 1, 2, 3].map((i) => <div key={i} className={cn("h-6 rounded-md", i === 0 ? "bg-[var(--accent-pick)]/20" : "bg-muted")} />)}
          </div>
          <div className="space-y-3 p-3.5">
            <div>
              <p className="text-[11px] text-muted-foreground">{role ? `${role.label} view` : "Your view"}</p>
              <p className="text-sm font-semibold">Good morning 👋</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[["Active", "24"], ["Done", "118"]].map(([k, v]) => (
                <div key={k} className="rounded-lg border bg-card p-2.5">
                  <p className="text-[10px] text-muted-foreground">{k}</p>
                  <p className="text-lg font-semibold tabular-nums">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex h-12 items-end gap-1 rounded-lg border bg-card p-2">
              {[40, 65, 50, 80, 62, 92, 74].map((h, i) => <motion.span key={i} initial={false} animate={{ height: `${h}%` }} className="flex-1 rounded-sm" style={{ background: "var(--accent-pick)", opacity: 0.35 + i * 0.09 }} />)}
            </div>
            <div className="flex items-center">
              <div className="flex -space-x-1.5 rtl:space-x-reverse">
                <AnimatePresence initial={false}>
                  {["You", ...prefs.invites].slice(0, 5).map((m) => (
                    <motion.span key={m} layout initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }} className="flex size-6 items-center justify-center rounded-full border-2 border-background text-[9px] font-bold text-primary-foreground" style={{ background: m === "You" ? "var(--accent-pick)" : hue(m) }}>
                      {m === "You" ? "AT" : m.slice(0, 2).toUpperCase()}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
              <span className="ms-2 text-[11px] text-muted-foreground">{prefs.invites.length + 1} {prefs.invites.length ? "members" : "member"}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ScreenOnboardingWizard({ defaultName = "Northwind Studio", maxInvites = 6, className }: ScreenOnboardingWizardProps) {
  const uid = useId();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [prefs, setPrefs] = useState<Prefs>({ name: defaultName, role: "", invites: [], mode: "light", accent: "blue" });
  const [draft, setDraft] = useState("");
  const [inviteErr, setInviteErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const first = useRef(true);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
  }, [step, done]);

  const set = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v }));
  const valid = [prefs.name.trim().length >= 2, !!prefs.role, true, true][step];
  const rtl = () => (root.current ? getComputedStyle(root.current).direction === "rtl" : false);

  const go = (to: number) => { setDir((to > step ? 1 : -1) * (rtl() ? -1 : 1)); setStep(to); };
  const next = () => {
    if (!valid || busy) return;
    if (step < STEPS.length - 1) return go(step + 1);
    setBusy(true);
    timer.current = window.setTimeout(() => { setBusy(false); setDone(true); }, 1300);
  };

  const addInvite = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) return;
    const bad = parts.find((p) => !EMAIL_RE.test(p));
    if (bad) return setInviteErr(`“${bad}” isn’t a valid email.`);
    const merged = [...new Set([...prefs.invites, ...parts])];
    if (merged.length > maxInvites) return setInviteErr(`You can invite up to ${maxInvites} people now. Add the rest later.`);
    set("invites", merged);
    setDraft("");
    setInviteErr("");
  };
  const onInviteKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      if (draft.trim()) { e.preventDefault(); e.stopPropagation(); addInvite(draft); }
    } else if (e.key === "Backspace" && !draft && prefs.invites.length) set("invites", prefs.invites.slice(0, -1));
    else if (e.key === "Escape") { setDraft(""); setInviteErr(""); }
  };

  const variants = useMemo(() => ({ enter: (d: number) => ({ opacity: 0, x: d * 48 }), center: { opacity: 1, x: 0 }, exit: (d: number) => ({ opacity: 0, x: d * -48 }) }), []);
  const h1 = "text-[1.65rem] font-semibold leading-tight tracking-tight outline-none";
  const sub = "mt-1.5 text-[15px] text-muted-foreground";

  return (
    <div ref={root} className={cn("flex h-full w-full overflow-hidden bg-background text-foreground", className)}>
      {/* progress rail: desktop only */}
      <nav aria-label="Setup progress" className="hidden w-64 shrink-0 flex-col border-e bg-muted/40 p-7 @5xl:flex">
        <div className="mb-10 flex items-center gap-2.5 text-[15px] font-semibold tracking-tight"><span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Rocket className="size-4" /></span> Lumen</div>
        <ol className="relative space-y-1">
          <span aria-hidden className="absolute start-[1.1rem] top-5 bottom-5 w-px bg-border" />
          {STEPS.map((s, i) => {
            const state = done || i < step ? "done" : i === step ? "current" : "todo";
            return (
              <li key={s.id}>
                <button type="button" disabled={i > step || busy} onClick={() => go(i)} aria-current={state === "current" ? "step" : undefined} className="relative flex w-full items-center gap-3.5 rounded-xl p-2 text-start transition-colors enabled:hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default">
                  <span className={cn("relative z-10 flex size-[1.65rem] shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors", state === "done" && "border-primary bg-primary text-primary-foreground", state === "current" && "border-primary bg-background text-primary", state === "todo" && "bg-background text-muted-foreground")}>
                    {state === "current" && <motion.span layoutId={`${uid}-ring`} className="absolute -inset-1.5 rounded-full border border-primary/40" transition={{ type: "spring", stiffness: 380, damping: 28 }} />}
                    {state === "done" ? <Check className="size-3.5" strokeWidth={3.2} /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-medium", state === "todo" && "text-muted-foreground")}>{s.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{s.hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* compact progress: below desktop */}
        <header className="shrink-0 border-b px-5 pb-3 pt-4 @md:px-8 @5xl:hidden">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{done ? "All set" : STEPS[step].label}</span>
            <span className="text-muted-foreground tabular-nums">{done ? "4 of 4" : `Step ${step + 1} of ${STEPS.length}`}</span>
          </div>
          <div className="mt-2.5 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={done ? 4 : step + 1} aria-label="Setup progress">
            {STEPS.map((s, i) => (
              <span key={s.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <motion.span className="block h-full origin-left rounded-full bg-primary rtl:origin-right" initial={false} animate={{ scaleX: done || i <= step ? 1 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} />
              </span>
            ))}
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <main className="flex min-w-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 py-6 @md:px-8 @3xl:px-10 @3xl:py-10">
              <div className="mx-auto max-w-[32rem]">
                {!done && <div className="mb-5 @3xl:hidden"><Preview prefs={prefs} compact /></div>}
                <AnimatePresence mode="wait" custom={dir} initial={false}>
                  <motion.div key={done ? "done" : step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ type: "spring", stiffness: 380, damping: 34 }}>
                    {done ? (
                      <div className="py-6 text-center" role="status">
                        <motion.div initial={{ scale: 0.3, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 330, damping: 14 }} className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-success/15 text-success"><Check className="size-8" strokeWidth={2.6} /></motion.div>
                        <h1 ref={heading} tabIndex={-1} className={cn(h1, "mt-6")}>{prefs.name.trim()} is ready</h1>
                        <p className={sub}>{prefs.invites.length ? `${prefs.invites.length} invitation${prefs.invites.length > 1 ? "s" : ""} on the way. ` : ""}Your workspace is set up and waiting.</p>
                        <div className="mt-6 flex justify-center gap-2">
                          <button type="button" className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-medium text-primary-foreground shadow-card hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Open workspace <ArrowRight className="size-[18px] rtl:-scale-x-100" /></button>
                          <button type="button" onClick={() => { setDone(false); setStep(0); setPrefs({ name: defaultName, role: "", invites: [], mode: "light", accent: "blue" }); }} className="h-11 rounded-xl border bg-card px-4 text-sm font-medium shadow-card hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Replay</button>
                        </div>
                      </div>
                    ) : step === 0 ? (
                      <div>
                        <h1 ref={heading} tabIndex={-1} className={h1}>Name your workspace</h1>
                        <p className={sub}>This is where your team’s projects and conversations live. You can change it any time.</p>
                        <div className="mt-6">
                          <label htmlFor={`${uid}-name`} className="mb-1.5 block text-sm font-medium">Workspace name</label>
                          <input id={`${uid}-name`} autoFocus value={prefs.name} onChange={(e) => set("name", e.target.value)} onKeyDown={(e) => e.key === "Enter" && next()} placeholder="Acme Inc." maxLength={32} aria-invalid={prefs.name.length > 0 && !valid} className={INPUT} />
                          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-muted-foreground" dir="ltr"><span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{slugify(prefs.name) || "workspace"}</span>.lumen.app</p>
                        </div>
                      </div>
                    ) : step === 1 ? (
                      <div>
                        <h1 ref={heading} tabIndex={-1} className={h1}>What best describes you?</h1>
                        <p className={sub}>We’ll set up the views that matter most for your role.</p>
                        <div role="radiogroup" aria-label="Your role" className="mt-6 grid grid-cols-1 gap-2.5 @md:grid-cols-2">
                          {ROLES.map((r) => {
                            const on = prefs.role === r.id;
                            return (
                              <label key={r.id} className={cn("relative flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 shadow-card transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", on ? "border-primary" : "hover:bg-muted/60")}>
                                <input type="radio" name={`${uid}-role`} className="sr-only" checked={on} onChange={() => set("role", r.id)} />
                                {on && <motion.span layoutId={`${uid}-role-bg`} className="absolute inset-0 rounded-xl bg-primary/8 ring-1 ring-primary" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                                <span className={cn("relative flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}><r.icon className="size-[18px]" /></span>
                                <span className="relative min-w-0"><span className="block text-sm font-medium">{r.label}</span><span className="block truncate text-xs text-muted-foreground">{r.note}</span></span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : step === 2 ? (
                      <div>
                        <h1 ref={heading} tabIndex={-1} className={h1}>Invite your team</h1>
                        <p className={sub}>Add teammates by email. Paste several at once, separated by commas.</p>
                        <div className="mt-6">
                          <label htmlFor={`${uid}-inv`} className="mb-1.5 block text-sm font-medium">Email addresses</label>
                          <div className={cn("flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border bg-card p-1.5 shadow-card transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30", inviteErr && "border-destructive")}>
                            <AnimatePresence initial={false}>
                              {prefs.invites.map((m) => (
                                <motion.span key={m} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ type: "spring", stiffness: 480, damping: 26 }} className="flex h-8 items-center gap-1.5 rounded-lg bg-accent ps-2.5 pe-1 text-[13px] text-accent-foreground">
                                  {m}
                                  <button type="button" aria-label={`Remove ${m}`} onClick={() => set("invites", prefs.invites.filter((x) => x !== m))} className="flex size-6 items-center justify-center rounded-md hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><X className="size-3.5" /></button>
                                </motion.span>
                              ))}
                            </AnimatePresence>
                            <input id={`${uid}-inv`} value={draft} onChange={(e) => { setDraft(e.target.value); if (inviteErr) setInviteErr(""); }} onKeyDown={onInviteKey} onBlur={() => draft.trim() && addInvite(draft)} placeholder={prefs.invites.length ? "Add another…" : "name@company.com"} inputMode="email" autoComplete="off" aria-invalid={!!inviteErr} aria-describedby={inviteErr ? `${uid}-inv-err` : undefined} className="h-8 min-w-[9rem] flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-muted-foreground/70" />
                          </div>
                          <AnimatePresence initial={false}>{inviteErr && <motion.p id={`${uid}-inv-err`} role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden pt-1.5 text-[13px] text-destructive">{inviteErr}</motion.p>}</AnimatePresence>
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <span className="text-xs text-muted-foreground">Suggested</span>
                            {SUGGESTED.filter((s) => !prefs.invites.includes(s)).map((s) => (
                              <button key={s} type="button" onClick={() => addInvite(s)} className="flex h-8 items-center gap-1 rounded-full border bg-card px-2.5 text-xs transition-[background-color,transform] hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Plus className="size-3" />{s.split("@")[0]}</button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h1 ref={heading} tabIndex={-1} className={h1}>Make it yours</h1>
                        <p className={sub}>Pick an appearance and an accent. The preview updates right away.</p>
                        <div role="radiogroup" aria-label="Appearance" className="mt-6 grid grid-cols-3 gap-2.5">
                          {MODES.map((m) => {
                            const on = prefs.mode === m.id;
                            return (
                              <label key={m.id} className={cn("relative flex h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border bg-card text-xs font-medium shadow-card transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", on ? "border-primary text-foreground" : "text-muted-foreground hover:bg-muted/60")}>
                                <input type="radio" name={`${uid}-mode`} className="sr-only" checked={on} onChange={() => set("mode", m.id)} />
                                {on && <motion.span layoutId={`${uid}-mode-bg`} className="absolute inset-0 rounded-xl bg-primary/8 ring-1 ring-primary" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                                <m.icon className="relative size-5" /><span className="relative">{m.label}</span>
                              </label>
                            );
                          })}
                        </div>
                        <p className="mb-2 mt-6 text-sm font-medium" id={`${uid}-acc`}>Accent colour</p>
                        <div role="radiogroup" aria-labelledby={`${uid}-acc`} className="flex gap-3">
                          {ACCENTS.map((a) => {
                            const on = prefs.accent === a.id;
                            return (
                              <label key={a.id} title={a.label} className="relative flex size-11 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50">
                                <input type="radio" name={`${uid}-acc`} aria-label={a.label} className="sr-only" checked={on} onChange={() => set("accent", a.id)} />
                                <motion.span animate={{ scale: on ? 1 : 0.82 }} whileHover={{ scale: on ? 1 : 0.92 }} transition={{ type: "spring", stiffness: 420, damping: 22 }} className="flex size-9 items-center justify-center rounded-full text-primary-foreground shadow-card" style={{ background: a.v }}>
                                  <Check className={cn("size-4 transition-opacity", on ? "opacity-100" : "opacity-0")} strokeWidth={3.2} />
                                </motion.span>
                                {on && <motion.span layoutId={`${uid}-acc-ring`} className="absolute inset-0 rounded-full border-2" style={{ borderColor: a.v }} transition={{ type: "spring", stiffness: 420, damping: 30 }} />}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {!done && (
              <footer className="flex shrink-0 items-center justify-between gap-3 border-t bg-background/80 px-5 py-3 backdrop-blur @md:px-8 @3xl:px-10">
                <button type="button" onClick={() => go(step - 1)} disabled={step === 0 || busy} className="flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium text-muted-foreground transition-colors enabled:hover:bg-muted enabled:hover:text-foreground disabled:opacity-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <ArrowLeft className="size-4 rtl:-scale-x-100" /> Back
                </button>
                <div className="flex items-center gap-2">
                  {step === 2 && !prefs.invites.length && <button type="button" onClick={next} className="h-11 rounded-xl px-3.5 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Skip for now</button>}
                  <motion.button type="button" whileTap={{ scale: valid ? 0.97 : 1 }} onClick={next} disabled={!valid || busy} className="flex h-11 min-w-32 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-medium text-primary-foreground shadow-card transition-[filter,opacity] hover:brightness-110 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    {busy ? <><LoaderCircle className="size-[18px] motion-safe:animate-spin" /> Creating…</> : step === STEPS.length - 1 ? <>Create workspace</> : <>Continue <ArrowRight className="size-[18px] rtl:-scale-x-100" /></>}
                  </motion.button>
                </div>
              </footer>
            )}
          </main>

          <aside aria-hidden className="hidden w-[19rem] shrink-0 items-center justify-center border-s bg-muted/40 p-6 @3xl:flex @5xl:w-[24rem] @5xl:p-10">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 240, damping: 24, delay: 0.1 }} className="w-full">
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Live preview</p>
              <Preview prefs={prefs} />
            </motion.div>
          </aside>
        </div>
      </div>
    </div>
  );
}
