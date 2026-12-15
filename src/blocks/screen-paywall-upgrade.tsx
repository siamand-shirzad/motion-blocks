// Paywall / upgrade screen: an upgrade dialog over a blurred app. A monthly/yearly toggle with a
// sliding pill morphs the prices (numbers roll between values, the billing note swaps), three
// plans are real radio cards with a shared highlight that glides to the pick, and the footer
// summarises the choice and runs a fake checkout that ends in a success state. On a phone the
// three cards collapse into a segmented plan picker plus one detailed card, and the dialog fills
// the screen. Esc or the close button dismisses the dialog to the app behind (which keeps an
// "Upgrade" button to bring it back); focus is trapped while open and returns to that button.
// Accessibility: role="dialog" + aria-modal, labelled and described, billing toggle is a
// radiogroup, plan cards are radios, the summary is a polite live region.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import { BarChart3, Check, Crown, LoaderCircle, Lock, Minus, ShieldCheck, Sparkles, X, Zap } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenPaywallUpgradeProps = {
  /** Discount for paying yearly, in percent. */
  yearlyDiscount?: number;
  /** Plan selected when the dialog opens. */
  initialPlan?: "free" | "pro" | "team";
  /** Open the dialog on mount. */
  defaultOpen?: boolean;
  className?: string;
};

type PlanId = "free" | "pro" | "team";
type Plan = { id: PlanId; name: string; blurb: string; monthly: number; features: { label: string; on: boolean }[]; icon: typeof Zap };

const PLANS: Plan[] = [
  { id: "free", name: "Free", blurb: "For trying things out", monthly: 0, icon: Zap, features: [{ label: "3 projects", on: true }, { label: "Basic analytics", on: true }, { label: "7-day history", on: true }, { label: "Advanced analytics", on: false }, { label: "Priority support", on: false }] },
  { id: "pro", name: "Pro", blurb: "For growing teams", monthly: 24, icon: Sparkles, features: [{ label: "Unlimited projects", on: true }, { label: "Advanced analytics", on: true }, { label: "Unlimited history", on: true }, { label: "Custom dashboards", on: true }, { label: "Priority support", on: false }] },
  { id: "team", name: "Team", blurb: "For whole organisations", monthly: 48, icon: Crown, features: [{ label: "Everything in Pro", on: true }, { label: "SSO and audit logs", on: true }, { label: "Role-based access", on: true }, { label: "Dedicated manager", on: true }, { label: "Priority support", on: true }] },
];

const perMonth = (p: Plan, yearly: boolean, discount: number) => (yearly ? Math.round(p.monthly * (1 - discount / 100)) : p.monthly);

/** A number that springs to its next value (used for the price). */
function Rolling({ value, prefix = "$" }: { value: number; prefix?: string }) {
  const [v, setV] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const c = animate(from.current, value, { type: "spring", stiffness: 160, damping: 20, onUpdate: (n) => { from.current = n; setV(n); } });
    return () => c.stop();
  }, [value]);
  return <span className="tabular-nums">{prefix}{Math.round(v)}</span>;
}

function Backdrop() {
  return (
    <div className="flex h-full w-full bg-background" aria-hidden>
      <div className="m-3 hidden w-56 shrink-0 space-y-2 rounded-2xl border bg-card p-3 @3xl:block">
        <div className="mb-4 h-8 w-24 rounded-lg bg-primary/80" />
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className={cn("h-9 rounded-xl", i === 1 ? "bg-muted" : "bg-muted/50")} />)}
      </div>
      <div className="min-w-0 flex-1 space-y-4 p-4 @3xl:ps-1 @3xl:pt-3">
        <div className="flex items-center justify-between"><div><div className="h-6 w-44 rounded-md bg-foreground/80" /><div className="mt-2 h-3.5 w-64 rounded bg-muted-foreground/40" /></div><div className="h-10 w-28 rounded-xl bg-primary" /></div>
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="rounded-2xl border bg-card p-4"><div className="h-3 w-16 rounded bg-muted-foreground/40" /><div className="mt-3 h-7 w-20 rounded bg-foreground/70" /></div>)}</div>
        <div className="rounded-2xl border bg-card p-5">
          <div className="mb-3 flex items-center gap-2"><BarChart3 className="size-4 text-chart-1" /><div className="h-4 w-36 rounded bg-foreground/70" /></div>
          <svg viewBox="0 0 400 120" className="h-36 w-full" preserveAspectRatio="none"><path d="M0 90 40 70 80 80 120 50 160 60 200 30 240 44 280 20 320 36 360 14 400 24V120H0Z" fill="var(--chart-1)" opacity=".25" /><path d="M0 90 40 70 80 80 120 50 160 60 200 30 240 44 280 20 320 36 360 14 400 24" stroke="var(--chart-1)" strokeWidth="3" fill="none" /></svg>
        </div>
      </div>
    </div>
  );
}

export function ScreenPaywallUpgrade({ yearlyDiscount = 20, initialPlan = "pro", defaultOpen = true, className }: ScreenPaywallUpgradeProps) {
  const uid = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [yearly, setYearly] = useState(true);
  const [sel, setSel] = useState<PlanId>(initialPlan);
  const [phase, setPhase] = useState<"pick" | "paying" | "done">("pick");
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const wasOpen = useRef(defaultOpen);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const plan = PLANS.find((p) => p.id === sel)!;
  const price = perMonth(plan, yearly, yearlyDiscount);
  const yearTotal = price * 12;
  const saved = plan.monthly * 12 - yearTotal;

  const close = () => setOpen(false);
  useEffect(() => {
    if (open) { wasOpen.current = true; window.setTimeout(() => dialog.current?.focus({ preventScroll: true }), 30); }
    else if (wasOpen.current) opener.current?.focus({ preventScroll: true });
  }, [open]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key !== "Tab") return;
    const f = Array.from(dialog.current!.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [href]")).filter((n) => n.offsetParent !== null || n.matches("input.sr-only"));
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const checkout = () => {
    if (sel === "free" || phase !== "pick") return;
    setPhase("paying");
    timer.current = window.setTimeout(() => setPhase("done"), 1500);
  };
  const reopen = () => { setPhase("pick"); setOpen(true); };

  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-background text-foreground", className)}>
      <motion.div aria-hidden={open} animate={{ filter: open ? "blur(7px)" : "blur(0px)", scale: open ? 1.015 : 1 }} transition={{ duration: 0.4 }} className={cn("size-full", open && "pointer-events-none select-none")}>
        <Backdrop />
      </motion.div>
      {!open && (
        <div className="absolute inset-x-0 bottom-6 flex justify-center">
          <motion.button ref={opener} type="button" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={reopen} className="flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-[15px] font-medium text-primary-foreground shadow-raised hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <Lock className="size-4" /> {phase === "done" ? `You’re on ${plan.name}` : "Unlock advanced analytics"}
          </motion.button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div key="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex items-stretch justify-center bg-foreground/25 @md:items-center @md:p-6" onPointerDown={(e) => e.target === e.currentTarget && close()}>
            <motion.div
              ref={dialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${uid}-title`}
              aria-describedby={`${uid}-desc`}
              tabIndex={-1}
              onKeyDown={onKey}
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="relative flex w-full max-w-[62rem] flex-col overflow-hidden bg-popover text-popover-foreground shadow-raised outline-none @md:max-h-full @md:rounded-3xl @md:border"
            >
              <button type="button" onClick={close} aria-label="Close" className="absolute end-3 top-3 z-10 flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><X className="size-5" /></button>

              <AnimatePresence mode="wait" initial={false}>
                {phase === "done" ? (
                  <motion.div key="done" role="status" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                    <motion.div initial={{ scale: 0.3, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 330, damping: 13 }} className="flex size-20 items-center justify-center rounded-full bg-success/15 text-success"><Check className="size-10" strokeWidth={2.6} /></motion.div>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <motion.span key={i} aria-hidden className="absolute size-2 rounded-full" style={{ background: `var(--chart-${(i % 5) + 1})` }} initial={{ x: 0, y: -40, opacity: 1 }} animate={{ x: Math.cos((i / 8) * 6.283) * 120, y: Math.sin((i / 8) * 6.283) * 90 - 40, opacity: 0, scale: 0.4 }} transition={{ duration: 0.9, ease: "easeOut" }} />)}
                    <h2 id={`${uid}-title`} className="mt-6 text-2xl font-semibold tracking-tight">Welcome to {plan.name}</h2>
                    <p id={`${uid}-desc`} className="mt-2 max-w-sm text-[15px] text-muted-foreground">Your workspace is upgraded. Advanced analytics and everything else in {plan.name} are unlocked now.</p>
                    <button type="button" onClick={close} className="mt-6 h-11 rounded-xl bg-primary px-6 text-[15px] font-medium text-primary-foreground shadow-card hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Start exploring</button>
                  </motion.div>
                ) : (
                  <motion.div key="pick" exit={{ opacity: 0 }} className="flex min-h-0 flex-1 flex-col">
                    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-8 @md:px-8 @3xl:px-10">
                      <div className="text-center">
                        <span className="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"><Lock className="size-3.5" /> Advanced analytics is a Pro feature</span>
                        <h2 id={`${uid}-title`} className="mt-3 text-2xl font-semibold tracking-tight @md:text-3xl">Unlock the full picture</h2>
                        <p id={`${uid}-desc`} className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">Cohorts, funnels and custom dashboards for your whole team. Cancel anytime.</p>
                      </div>

                      <div role="radiogroup" aria-label="Billing period" className="relative mx-auto mt-6 flex w-fit rounded-full border bg-muted p-1">
                        {[{ y: false, l: "Monthly" }, { y: true, l: "Yearly" }].map((o) => (
                          <label key={o.l} className={cn("relative flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", yearly === o.y ? "text-foreground" : "text-muted-foreground")}>
                            <input type="radio" name={`${uid}-bill`} className="sr-only" checked={yearly === o.y} onChange={() => setYearly(o.y)} />
                            {yearly === o.y && <motion.span layoutId={`${uid}-pill`} className="absolute inset-0 rounded-full bg-card shadow-card" transition={{ type: "spring", stiffness: 440, damping: 34 }} />}
                            <span className="relative">{o.l}</span>
                            {o.y && <span className="relative rounded-full bg-success/15 px-1.5 py-0.5 text-[11px] font-semibold text-success">-{yearlyDiscount}%</span>}
                          </label>
                        ))}
                      </div>

                      {/* phone: compact plan picker */}
                      <div role="radiogroup" aria-label="Plan" className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 @2xl:hidden">
                        {PLANS.map((p) => (
                          <label key={p.id} className={cn("relative flex h-11 cursor-pointer items-center justify-center rounded-lg text-sm font-medium has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", sel === p.id ? "text-foreground" : "text-muted-foreground")}>
                            <input type="radio" name={`${uid}-plan-m`} className="sr-only" checked={sel === p.id} onChange={() => setSel(p.id)} />
                            {sel === p.id && <motion.span layoutId={`${uid}-mpill`} className="absolute inset-0 rounded-lg bg-card shadow-card" transition={{ type: "spring", stiffness: 440, damping: 34 }} />}
                            <span className="relative">{p.name}</span>
                          </label>
                        ))}
                      </div>

                      <div role="radiogroup" aria-label="Choose a plan" className="mt-5 grid grid-cols-1 gap-3 @2xl:mt-7 @2xl:grid-cols-3">
                        {PLANS.map((p) => {
                          const on = sel === p.id;
                          const pr = perMonth(p, yearly, yearlyDiscount);
                          const popular = p.id === "pro";
                          return (
                            <label key={p.id} className={cn("relative cursor-pointer flex-col rounded-2xl border bg-card p-5 shadow-card transition-[transform,box-shadow] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 @2xl:flex @2xl:hover:-translate-y-0.5", on ? "flex" : "hidden")}>
                              <input type="radio" name={`${uid}-plan`} className="sr-only" checked={on} onChange={() => setSel(p.id)} />
                              {on && <motion.span layoutId={`${uid}-card`} className="absolute inset-0 rounded-2xl bg-primary/5 ring-2 ring-primary" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                              {popular && <span className="absolute -top-3 start-5 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground shadow-card">Most popular</span>}
                              <div className="relative flex items-center gap-2.5">
                                <span className={cn("flex size-9 items-center justify-center rounded-xl transition-colors", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}><p.icon className="size-[18px]" /></span>
                                <div><p className="text-[15px] font-semibold leading-tight">{p.name}</p><p className="text-xs text-muted-foreground">{p.blurb}</p></div>
                                <span className={cn("ms-auto flex size-5 items-center justify-center rounded-full border-2 transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{on && <Check className="size-3" strokeWidth={4} />}</span>
                              </div>
                              <p className="relative mt-5 flex items-baseline gap-1">
                                <span className="text-4xl font-semibold tracking-tight"><Rolling value={pr} /></span>
                                <span className="text-sm text-muted-foreground">{p.monthly ? "/ user / mo" : "forever"}</span>
                              </p>
                              <p className="relative mt-1 h-5 text-xs text-muted-foreground">
                                <AnimatePresence mode="wait" initial={false}>
                                  <motion.span key={`${p.id}-${yearly}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }} className="block">
                                    {!p.monthly ? "No credit card needed" : yearly ? `Billed $${pr * 12} yearly` : "Billed monthly"}
                                  </motion.span>
                                </AnimatePresence>
                              </p>
                              <ul className="relative mt-4 space-y-2.5 border-t pt-4">
                                {p.features.map((f) => (
                                  <li key={f.label} className={cn("flex items-center gap-2.5 text-sm", f.on ? "text-foreground" : "text-muted-foreground/70")}>
                                    {f.on ? <Check className="size-4 shrink-0 text-success" strokeWidth={3} /> : <Minus className="size-4 shrink-0" />}
                                    <span className={cn(!f.on && "line-through decoration-muted-foreground/40")}>{f.label}</span>
                                  </li>
                                ))}
                              </ul>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <footer className="flex shrink-0 flex-col gap-3 border-t bg-card/60 px-5 py-4 @md:flex-row @md:items-center @md:justify-between @md:px-8 @3xl:px-10">
                      <div aria-live="polite" className="min-w-0 text-sm">
                        {sel === "free" ? <p className="text-muted-foreground">You’re on the Free plan today.</p> : (
                          <>
                            <p className="font-medium"><span>{plan.name}</span> · <span className="tabular-nums">${yearly ? yearTotal : price}</span> {yearly ? "billed yearly" : "per user, monthly"}</p>
                            <p className="text-xs text-muted-foreground">{yearly && saved > 0 ? <span className="font-medium text-success">You save ${saved} a year · </span> : null}<ShieldCheck className="-mt-0.5 me-1 inline size-3.5" />14-day money-back guarantee</p>
                          </>
                        )}
                      </div>
                      <motion.button type="button" whileTap={{ scale: 0.97 }} disabled={sel === "free" || phase === "paying"} onClick={checkout} className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-7 text-[15px] font-semibold text-primary-foreground shadow-card transition-[filter,opacity] hover:brightness-110 disabled:opacity-45 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                        {phase === "paying" ? <><LoaderCircle className="size-[18px] motion-safe:animate-spin" /> Processing…</> : sel === "free" ? "Current plan" : `Upgrade to ${plan.name}`}
                      </motion.button>
                    </footer>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
