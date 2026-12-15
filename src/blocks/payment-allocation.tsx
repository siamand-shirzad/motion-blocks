// Payment allocation: the "record a receipt" dialog. Type the amount received
// and it is spread over the customer's open invoices, oldest first, each row
// filling like a progress bar. Anything left after the last invoice becomes
// on-account credit. Type into an invoice's own box to override it by hand:
// that row is pinned and the rest re-flow around it ("Auto-allocate" resets).
//
// Guards: an invoice can never take more than it owes (the value snaps back
// and the row shakes), and manual amounts can never exceed the payment (the
// amount field shakes, a message explains, Save stays disabled).
//
// The dialog traps focus, closes on Escape, locks page scroll and restores
// focus to the button that opened it. Money fields are dir="ltr".

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { CircleCheck, TriangleAlert, Wallet, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type OpenInvoice = { id: string; number: string; date: string; due: number };

export type PaymentAllocationProps = {
  customer?: string;
  invoices?: OpenInvoice[];
  currency?: string;
  defaultAmount?: number;
  /** Open on first render (the demo uses this so there is something to see). */
  defaultOpen?: boolean;
  onSave?: (r: { amount: number; method: string; allocations: Record<string, number>; onAccount: number }) => void;
  className?: string;
};

const INVOICES: OpenInvoice[] = [
  { id: "i1", number: "INV-0388", date: "Oct 02", due: 2400 },
  { id: "i2", number: "INV-0402", date: "Oct 21", due: 1850.5 },
  { id: "i3", number: "INV-0419", date: "Nov 09", due: 3120 },
  { id: "i4", number: "INV-0431", date: "Nov 30", due: 960 },
];
const METHODS = ["Bank transfer", "Cash", "Card", "Cheque"];
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

function MoneyInput({ value, onValue, label, className, invalid }: { value: number; onValue: (n: number) => void; label: string; className?: string; invalid?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null) {
      const n = Number(draft.replace(/[^\d.]/g, ""));
      onValue(draft.trim() === "" || !Number.isFinite(n) ? 0 : round2(n));
    }
    setDraft(null);
  };
  return (
    <input
      aria-label={label}
      aria-invalid={invalid || undefined}
      inputMode="decimal"
      dir="ltr"
      value={draft ?? (value === 0 ? "" : String(value))}
      placeholder="0.00"
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape" && draft !== null) {
          e.stopPropagation();
          setDraft(null);
        }
      }}
      className={cn("h-10 rounded-lg border bg-background px-2.5 text-end text-sm tabular-nums outline-none transition-colors hover:border-input focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive", className)}
    />
  );
}

function Shaker({ trigger, children, className }: { trigger: number; children: React.ReactNode; className?: string }) {
  const controls = useAnimationControls();
  useEffect(() => {
    if (trigger > 0) controls.start({ x: [0, -7, 6, -4, 2, 0], transition: { duration: 0.38 } });
  }, [trigger, controls]);
  return <motion.div animate={controls} className={className}>{children}</motion.div>;
}

export function PaymentAllocation({ customer = "Halden & Moore Interiors", invoices = INVOICES, currency = "USD", defaultAmount = 5000, defaultOpen = false, onSave, className }: PaymentAllocationProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [done, setDone] = useState<{ amount: number; onAccount: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

  return (
    <div className={className}>
      <button
        ref={trigger}
        type="button"
        onClick={() => {
          setDone(null);
          setOpen(true);
        }}
        className="flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card outline-none transition-transform active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Wallet className="size-4" /> Record payment
      </button>
      {done && !open && (
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <CircleCheck className="size-4 text-success" /> Saved {money(done.amount)}{done.onAccount > 0 && ` (${money(done.onAccount)} on account)`}
        </motion.p>
      )}
      <AnimatePresence>
        {open && (
          <Dialog
            customer={customer}
            invoices={invoices}
            defaultAmount={defaultAmount}
            money={money}
            onClose={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
            onSave={(r) => {
              onSave?.(r);
              setDone({ amount: r.amount, onAccount: r.onAccount });
              setOpen(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Dialog({ customer, invoices, defaultAmount, money, onClose, onSave }: { customer: string; invoices: OpenInvoice[]; defaultAmount: number; money: (n: number) => string; onClose: () => void; onSave: NonNullable<PaymentAllocationProps["onSave"]> }) {
  const [amount, setAmount] = useState(defaultAmount);
  const [method, setMethod] = useState(METHODS[0]);
  const [manual, setManual] = useState<Record<string, number>>({});
  const [shake, setShake] = useState<Record<string, number>>({});
  const [amountShake, setAmountShake] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = ref.current?.querySelector<HTMLInputElement>("input");
    first?.focus();
    first?.select();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const calc = useMemo(() => {
    const manualSum = round2(Object.values(manual).reduce((a, b) => a + b, 0));
    let left = round2(amount - manualSum);
    const over = left < 0;
    if (over) left = 0;
    const alloc: Record<string, number> = {};
    for (const inv of invoices) {
      if (inv.id in manual) alloc[inv.id] = manual[inv.id];
      else {
        const take = Math.min(left, inv.due);
        alloc[inv.id] = round2(take);
        left = round2(left - take);
      }
    }
    return { alloc, onAccount: left, over, manualSum };
  }, [amount, manual, invoices]);

  const allocated = round2(Object.values(calc.alloc).reduce((a, b) => a + b, 0));
  const canSave = amount > 0 && !calc.over;
  const setRow = (inv: OpenInvoice, n: number) => {
    const clamped = Math.min(inv.due, n);
    if (n > inv.due) setShake((s) => ({ ...s, [inv.id]: (s[inv.id] ?? 0) + 1 }));
    setManual((m) => ({ ...m, [inv.id]: clamped }));
  };
  const trySave = () => {
    if (!canSave) {
      setAmountShake((n) => n + 1);
      return;
    }
    onSave({ amount, method, allocations: calc.alloc, onAccount: calc.onAccount });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    } else if (e.key === "Tab" && ref.current) {
      const f = [...ref.current.querySelectorAll<HTMLElement>("button,input,select,[tabindex]:not([tabindex='-1'])")].filter((x) => !x.hasAttribute("disabled"));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault();
        f[0].focus();
      }
    }
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onKeyDown={onKey}>
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]" onClick={onClose} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Record payment"
        initial={{ y: 28, scale: 0.97, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 16, scale: 0.98, opacity: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="relative max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border bg-popover p-5 text-popover-foreground shadow-raised"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Record payment</h2>
            <p className="text-xs text-muted-foreground">{customer}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"><X className="size-4" /></button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
            Amount received
            <Shaker trigger={amountShake}>
              <MoneyInput label="Amount received" value={amount} onValue={setAmount} invalid={calc.over} className="w-full text-base font-semibold text-foreground" />
            </Shaker>
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
            Method
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="h-10 rounded-lg border bg-background px-2.5 text-sm font-normal text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">Open invoices, oldest first</p>
          <button type="button" disabled={Object.keys(manual).length === 0} onClick={() => setManual({})} className="h-8 rounded-md px-2 text-xs font-medium text-primary outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40">Auto-allocate</button>
        </div>
        <ul className="mt-1.5 grid gap-1.5">
          {invoices.map((inv) => {
            const a = calc.alloc[inv.id] ?? 0;
            const pct = inv.due ? Math.min(100, (a / inv.due) * 100) : 0;
            const pinned = inv.id in manual;
            return (
              <li key={inv.id}>
                <Shaker trigger={shake[inv.id] ?? 0} className="relative overflow-hidden rounded-xl border bg-card">
                  <motion.span aria-hidden className="absolute inset-y-0 start-0 bg-success/12" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }} />
                  <div className="relative flex items-center gap-3 p-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-tight">{inv.number}{pinned && <span className="ms-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">Manual</span>}</p>
                      <p className="text-[11px] text-muted-foreground">{inv.date} · owes <span dir="ltr" className="tabular-nums">{money(inv.due)}</span>{pct >= 100 && <span className="ms-1 text-success">· settled</span>}</p>
                    </div>
                    <MoneyInput label={`Allocation for ${inv.number}`} value={a} onValue={(n) => setRow(inv, n)} className="w-28" />
                  </div>
                </Shaker>
              </li>
            );
          })}
          <AnimatePresence initial={false}>
            {calc.onAccount > 0 && (
              <motion.li initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="flex items-center justify-between rounded-xl border border-dashed border-primary/50 bg-accent/60 px-3 py-2.5 text-sm">
                  <span className="font-medium text-accent-foreground">On-account credit</span>
                  <span dir="ltr" className="font-semibold tabular-nums text-accent-foreground">{money(calc.onAccount)}</span>
                </div>
              </motion.li>
            )}
          </AnimatePresence>
        </ul>

        <AnimatePresence>
          {calc.over && (
            <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> Manual allocations ({money(calc.manualSum)}) are more than the {money(amount)} received. Lower an invoice or raise the amount.
            </motion.p>
          )}
        </AnimatePresence>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-xs text-muted-foreground">
            Allocated <span dir="ltr" className="font-semibold tabular-nums text-foreground">{money(allocated)}</span> of <span dir="ltr" className="tabular-nums">{money(amount)}</span>
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-lg border px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">Cancel</button>
            <button type="button" aria-disabled={!canSave} onClick={trySave} className={cn("h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", !canSave && "opacity-50")}>Save payment</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
