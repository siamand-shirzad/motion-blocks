// Billing settings screen: three plan cards under a monthly / yearly toggle whose prices roll to
// their new digits, usage meters that fill in (and turn amber near the limit), the payment method
// as a little card with an update dialog (live number formatting, expiry and CVC validation,
// brand detection) and an invoice history with a download button that goes spinner then check.
//
// Press is the gesture: toggle, switch plan (an inline confirm so nothing happens by accident),
// update card, download. Container queries only: one column on phones, plans in a row from @3xl,
// a side column from @5xl. The dialog traps focus, closes on Escape and returns focus. Toasts are
// a polite live region and reduced motion calms every spring.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, CreditCard, Download, LoaderCircle, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenSettingsBillingProps = {
  /** Start on yearly billing. */
  yearly?: boolean;
  /** Percent saved by paying yearly (display only). */
  discount?: number;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const INPUT = "h-11 w-full rounded-xl border bg-background px-3 text-sm tabular-nums outline-none transition-colors placeholder:text-muted-foreground hover:border-ring/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive";

type PlanKey = "Starter" | "Pro" | "Business";
const PLANS: { key: PlanKey; monthly: number; blurb: string; features: string[]; popular?: boolean }[] = [
  { key: "Starter", monthly: 0, blurb: "For individuals trying things out", features: ["3 projects", "5 GB storage", "Community support"] },
  { key: "Pro", monthly: 24, blurb: "For growing product teams", features: ["25 projects", "100 GB storage", "Priority email support", "Version history"], popular: true },
  { key: "Business", monthly: 48, blurb: "For companies with compliance needs", features: ["Unlimited projects", "1 TB storage", "SSO and audit logs", "Dedicated manager"] },
];

const USAGE = [
  { label: "Seats", used: 8, max: 10, unit: "" },
  { label: "Storage", used: 62.4, max: 100, unit: " GB" },
  { label: "API requests", used: 412, max: 500, unit: "k" },
  { label: "Projects", used: 14, max: 25, unit: "" },
];

const INVOICES = [
  { id: "INV-0412", date: "Dec 14, 2026", amount: 192, status: "Paid" },
  { id: "INV-0398", date: "Nov 14, 2026", amount: 192, status: "Paid" },
  { id: "INV-0377", date: "Oct 14, 2026", amount: 168, status: "Paid" },
  { id: "INV-0351", date: "Sep 14, 2026", amount: 168, status: "Paid" },
  { id: "INV-0329", date: "Aug 14, 2026", amount: 144, status: "Paid" },
];

function Digit({ d }: { d: number }) {
  return (
    <span aria-hidden className="relative inline-block h-[1.15em] w-[0.6em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" initial={false} animate={{ y: `${-d * 10}%` }} transition={{ type: "spring", stiffness: 170, damping: 22 }}>
        {Array.from({ length: 10 }, (_, n) => <span key={n} className="flex h-[1.15em] items-center justify-center">{n}</span>)}
      </motion.span>
    </span>
  );
}
function Roll({ value, prefix = "", className }: { value: number; prefix?: string; className?: string }) {
  const text = String(value);
  return (
    <span dir="ltr" className={cn("inline-flex items-center tabular-nums leading-none", className)}>
      <span className="sr-only">{prefix}{text}</span>
      {prefix && <span aria-hidden>{prefix}</span>}
      {[...text].map((ch, i) => <Digit key={text.length - i} d={Number(ch)} />)}
    </span>
  );
}

const brandOf = (n: string) => (n.startsWith("4") ? "Visa" : /^5[1-5]/.test(n) ? "Mastercard" : /^3[47]/.test(n) ? "Amex" : "Card");

export function ScreenSettingsBilling({ yearly: startYearly = false, discount = 20, className }: ScreenSettingsBillingProps) {
  const id = useId();
  const [yearly, setYearly] = useState(startYearly);
  const [plan, setPlan] = useState<PlanKey>("Pro");
  const [confirm, setConfirm] = useState<PlanKey | null>(null);
  const [card, setCard] = useState({ brand: "Visa", last4: "4242", exp: "08/28" });
  const [dialog, setDialog] = useState(false);
  const [dl, setDl] = useState<Record<string, "busy" | "done">>({});
  const [toast, setToast] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const price = (m: number) => (yearly ? Math.round(m * (1 - discount / 100)) : m);
  const download = (invId: string) => {
    setDl((s) => ({ ...s, [invId]: "busy" }));
    timers.current.push(window.setTimeout(() => setDl((s) => ({ ...s, [invId]: "done" })), 900));
    timers.current.push(window.setTimeout(() => setDl((s) => { const { [invId]: _, ...rest } = s; return rest; }), 2800));
  };

  return (
    <div className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 @3xl:px-8 @3xl:py-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Settings</p>
          <h1 className="text-lg font-semibold tracking-tight">Billing</h1>
        </div>
        <p className="hidden items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs @md:flex"><span className="size-1.5 rounded-full bg-success" aria-hidden />Renews Jan 14, 2027</p>
      </header>

      <main className="min-h-0 flex-1 overflow-auto p-4 @3xl:p-8">
        <div className="mx-auto grid max-w-6xl gap-6 @5xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="flex min-w-0 flex-col gap-6">
            <section aria-label="Plans">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">Choose a plan</h2>
                <div role="radiogroup" aria-label="Billing period" className="relative flex rounded-xl bg-muted p-1">
                  {([false, true] as const).map((y) => (
                    <button key={String(y)} type="button" role="radio" aria-checked={yearly === y} onClick={() => setYearly(y)} className={cn("relative flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-colors", FOCUS, yearly === y ? "text-foreground" : "text-muted-foreground")}>
                      {yearly === y && <motion.span layoutId={`${id}-period`} transition={SPRING} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
                      <span className="relative">{y ? "Yearly" : "Monthly"}</span>
                      {y && <span className="relative rounded-full bg-success/15 px-1.5 text-[10px] font-semibold text-success">-{discount}%</span>}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 @3xl:grid-cols-3">
                {PLANS.map((p, idx) => {
                  const current = plan === p.key;
                  const asking = confirm === p.key;
                  const direction = PLANS.findIndex((x) => x.key === plan) < idx ? "Upgrade" : "Downgrade";
                  return (
                    <motion.article key={p.key} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: idx * 0.06 }} aria-label={`${p.key} plan`} className={cn("relative flex flex-col rounded-2xl border bg-card p-4 shadow-card @3xl:p-5", current && "border-primary/60")}>
                      {current && <motion.span layoutId={`${id}-current`} transition={SPRING} className="pointer-events-none absolute -inset-px rounded-2xl ring-2 ring-primary" />}
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold">{p.key}</h3>
                        {p.popular && <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary"><Sparkles className="size-3" aria-hidden />Popular</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{p.blurb}</p>
                      <p className="mt-4 flex items-baseline gap-1">
                        <Roll value={price(p.monthly)} prefix="$" className="text-3xl font-semibold tracking-tight" />
                        <span className="text-xs text-muted-foreground">{p.monthly ? "/ seat / mo" : "forever"}</span>
                      </p>
                      <p className="mt-1 h-4 text-xs text-muted-foreground">{p.monthly && yearly ? `Billed yearly, $${price(p.monthly) * 12} per seat` : ""}</p>
                      <ul className="mt-3 flex flex-1 flex-col gap-2 text-sm">
                        {p.features.map((f) => <li key={f} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-success" aria-hidden />{f}</li>)}
                      </ul>
                      <div className="mt-5 min-h-11">
                        {current ? (
                          <p className="flex h-11 items-center justify-center rounded-xl bg-primary/10 text-sm font-medium text-primary">Current plan</p>
                        ) : asking ? (
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setConfirm(null)} className={cn("h-11 flex-1 rounded-xl border text-sm font-medium hover:bg-muted", FOCUS)}>Cancel</button>
                            <button type="button" autoFocus onClick={() => { setPlan(p.key); setConfirm(null); setToast(`You're now on ${p.key}`); }} className={cn("h-11 flex-1 rounded-xl bg-primary text-sm font-medium text-primary-foreground active:scale-95", FOCUS)}>Confirm</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setConfirm(p.key)} className={cn("h-11 w-full rounded-xl border text-sm font-medium transition-[background-color,transform] hover:bg-muted active:scale-[0.97]", FOCUS)}>{direction} to {p.key}</button>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </section>

            <section aria-label="Invoice history" className="rounded-2xl border bg-card shadow-card">
              <h2 className="px-4 pb-2 pt-4 text-sm font-semibold @3xl:px-5">Invoice history</h2>
              <ul>
                {INVOICES.map((v) => {
                  const st = dl[v.id];
                  return (
                    <li key={v.id} className="flex items-center gap-3 border-t px-4 py-2.5 @3xl:px-5">
                      <div className="min-w-0 flex-1"><p className="text-sm font-medium">{v.date}</p><p className="text-xs text-muted-foreground">{v.id}</p></div>
                      <p className="text-sm font-medium tabular-nums">${v.amount.toFixed(2)}</p>
                      <span className="hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium @md:flex"><span className="size-1.5 rounded-full bg-success" aria-hidden />{v.status}</span>
                      <button type="button" disabled={st === "busy"} onClick={() => download(v.id)} aria-label={`Download invoice ${v.id}`} className={cn("flex size-10 items-center justify-center rounded-xl border transition-[background-color,transform] hover:bg-muted active:scale-90", FOCUS)}>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span key={st ?? "idle"} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={{ duration: 0.12 }}>
                            {st === "busy" ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden /> : st === "done" ? <Check className="size-4 text-success" aria-hidden /> : <Download className="size-4" aria-hidden />}
                          </motion.span>
                        </AnimatePresence>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-6 @3xl:grid @3xl:grid-cols-2 @5xl:flex">
            <section aria-label="Usage" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
              <h2 className="text-sm font-semibold">Usage this cycle</h2>
              <ul className="mt-4 flex flex-col gap-4">
                {USAGE.map((u, i) => {
                  const pct = (u.used / u.max) * 100;
                  return (
                    <li key={u.label}>
                      <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{u.label}</span><span className="text-xs tabular-nums text-muted-foreground">{u.used}{u.unit} of {u.max}{u.unit}</span></div>
                      <div role="progressbar" aria-label={u.label} aria-valuemin={0} aria-valuemax={u.max} aria-valuenow={u.used} className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ ...SPRING, delay: 0.1 + i * 0.07 }} className={cn("h-full rounded-full", pct >= 90 ? "bg-destructive" : pct >= 80 ? "bg-warning" : "bg-primary")} />
                      </div>
                      {pct >= 80 && <p className="mt-1 text-xs text-muted-foreground">{Math.round(pct)}% used. Consider upgrading soon.</p>}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section aria-label="Payment method" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
              <h2 className="text-sm font-semibold">Payment method</h2>
              <div className="relative mt-4 aspect-[1.7] overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-chart-4 p-4 text-primary-foreground shadow-raised">
                <span aria-hidden className="absolute -end-10 -top-10 size-40 rounded-full bg-primary-foreground/10" />
                <span aria-hidden className="absolute -bottom-16 start-8 size-40 rounded-full bg-primary-foreground/10" />
                <div className="relative flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between"><span aria-hidden className="h-7 w-10 rounded-md bg-primary-foreground/30" /><span className="text-sm font-semibold italic">{card.brand}</span></div>
                  <div>
                    <p dir="ltr" className="text-lg font-medium tabular-nums tracking-widest">•••• •••• •••• {card.last4}</p>
                    <div className="mt-1 flex justify-between text-xs opacity-85"><span>Maya Chen</span><span className="tabular-nums">Exp {card.exp}</span></div>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setDialog(true)} className={cn("mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-[background-color,transform] hover:bg-muted active:scale-[0.97]", FOCUS)}><CreditCard className="size-4" aria-hidden />Update card</button>
            </section>
          </div>
        </div>
      </main>

      <CardDialog open={dialog} onClose={() => setDialog(false)} onSave={(c) => { setCard(c); setToast(`${c.brand} ending ${c.last4} saved`); }} />

      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-5 z-40 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.p key={toast} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="flex items-center gap-2 rounded-xl border bg-popover px-4 py-2.5 text-sm font-medium shadow-raised"><Check className="size-4 text-success" aria-hidden />{toast}</motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CardDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (c: { brand: string; last4: string; exp: string }) => void }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const [num, setNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    setNum(""); setExp(""); setCvc(""); setTried(false);
    window.setTimeout(() => ref.current?.querySelector<HTMLElement>("input")?.focus(), 30);
    return () => (opener.current as HTMLElement | null)?.focus?.();
  }, [open]);

  const digits = num.replace(/\D/g, "");
  const [mm, yy] = exp.split("/");
  const err = {
    num: digits.length < 15 ? "Enter the full card number." : "",
    exp: !/^\d\d\/\d\d$/.test(exp) || Number(mm) < 1 || Number(mm) > 12 || Number(yy) < 26 ? "Use a future date, MM/YY." : "",
    cvc: cvc.length < 3 ? "3 or 4 digits." : "",
  };
  const submit = () => {
    setTried(true);
    if (err.num || err.exp || err.cvc) return;
    onSave({ brand: brandOf(digits), last4: digits.slice(-4), exp });
    onClose();
  };
  const trap = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab" || !ref.current) return;
    const f = [...ref.current.querySelectorAll<HTMLElement>("input,button:not([disabled])")];
    const a = document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  const row = (label: string, key: "num" | "exp" | "cvc", value: string, set: (v: string) => void, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-${key}`} className="text-sm font-medium">{label}</label>
      <input id={`${id}-${key}`} dir="ltr" value={value} onChange={(e) => set(e.target.value)} aria-invalid={tried && !!err[key]} aria-describedby={`${id}-${key}-e`} className={INPUT} {...props} />
      <p id={`${id}-${key}-e`} role={tried && err[key] ? "alert" : undefined} className="min-h-4 text-xs text-destructive">{tried ? err[key] : ""}</p>
    </div>
  );
  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-30 flex items-end justify-center @md:items-center @md:p-4" onKeyDown={trap}>
          <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-foreground/40 backdrop-blur-[2px]" />
          <motion.form noValidate ref={ref as React.Ref<HTMLFormElement>} onSubmit={(e) => { e.preventDefault(); submit(); }} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30 }} transition={SPRING} className="relative w-full max-w-md rounded-t-3xl border bg-popover p-5 shadow-raised @md:rounded-2xl">
            <div className="flex items-start justify-between">
              <h2 id={`${id}-t`} className="text-base font-semibold">Update payment method</h2>
              <button type="button" onClick={onClose} aria-label="Close" className={cn("flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted", FOCUS)}><X className="size-4" aria-hidden /></button>
            </div>
            <div className="mt-3 flex flex-col gap-1">
              {row("Card number", "num", num.replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim(), (v) => setNum(v.replace(/\D/g, "").slice(0, 16)), { inputMode: "numeric", autoComplete: "cc-number", placeholder: "4242 4242 4242 4242" })}
              <div className="grid grid-cols-2 gap-3">
                {row("Expiry", "exp", exp, (v) => { const d = v.replace(/\D/g, "").slice(0, 4); setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }, { inputMode: "numeric", autoComplete: "cc-exp", placeholder: "MM/YY" })}
                {row("CVC", "cvc", cvc, (v) => setCvc(v.replace(/\D/g, "").slice(0, 4)), { inputMode: "numeric", autoComplete: "cc-csc", placeholder: "123" })}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Detected: {brandOf(digits)}. Demo only, nothing is sent anywhere.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={cn("h-11 rounded-xl px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Cancel</button>
              <button type="submit" className={cn("h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card active:scale-[0.97]", FOCUS)}>Save card</button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
