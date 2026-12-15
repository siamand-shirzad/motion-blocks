// Document totals: the box under an invoice. Subtotal, a discount that can be a
// flat amount or a percentage, tax, shipping, the grand total, what has already
// been received and the amount still due. Every figure rolls to its new value
// with a spring as you type, and the amount-due row changes state (Due,
// Paid in full, Credit) with a colour and icon, never colour alone.
//
// Maths follows the usual invoice order: discount comes off the subtotal, tax
// is charged on what remains, shipping is added untaxed. Inputs commit on
// blur or Enter, clamp to sensible ranges and accept Arrow Up/Down. Money is
// always dir="ltr"; labels follow the page direction.

import { useEffect, useState } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { CircleCheck, CircleDollarSign, Clock } from "lucide-react";

import { cn } from "@/lib/cn";

export type DocumentTotalsProps = {
  subtotal?: number;
  defaultDiscount?: number;
  defaultDiscountMode?: "amount" | "percent";
  defaultTaxRate?: number;
  defaultShipping?: number;
  defaultReceived?: number;
  currency?: string;
  /** Spring stiffness of the roll-up. */
  stiffness?: number;
  editable?: boolean;
  onChange?: (t: { discount: number; tax: number; total: number; due: number }) => void;
  className?: string;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

function Roll({ value, currency, stiffness, className }: { value: number; currency: string; stiffness: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const text = useTransform(mv, (v) => fmt.format(Math.abs(v) < 0.005 ? 0 : v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { type: "spring", stiffness, damping: 28, restDelta: 0.005 });
    return () => c.stop();
  }, [value, stiffness, reduce, mv]);
  return <motion.span dir="ltr" className={cn("tabular-nums", className)}>{text}</motion.span>;
}

function Field({ label, value, onValue, max, step = 1, suffix }: { label: string; value: number; onValue: (n: number) => void; max?: number; step?: number; suffix?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(0, round2(n)));
  const commit = () => {
    if (draft !== null) {
      const n = Number(draft.replace(/[^\d.]/g, ""));
      if (draft.trim() !== "" && Number.isFinite(n)) onValue(clamp(n));
    }
    setDraft(null);
  };
  return (
    <div className="relative">
      <input
        aria-label={label}
        inputMode="decimal"
        dir="ltr"
        value={draft ?? String(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "Escape") setDraft(null);
          else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            onValue(clamp(value + (e.key === "ArrowUp" ? step : -step)));
            setDraft(null);
          }
        }}
        className={cn("h-10 w-28 rounded-lg border bg-background px-2.5 text-end text-sm tabular-nums outline-none transition-colors hover:border-input focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50", suffix && "pe-7")}
      />
      {suffix && <span className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-xs text-muted-foreground">{suffix}</span>}
    </div>
  );
}

export function DocumentTotals({
  subtotal = 2480,
  defaultDiscount = 5,
  defaultDiscountMode = "percent",
  defaultTaxRate = 20,
  defaultShipping = 45,
  defaultReceived = 1000,
  currency = "USD",
  stiffness = 220,
  editable = true,
  onChange,
  className,
}: DocumentTotalsProps) {
  const [discount, setDiscount] = useState(defaultDiscount);
  const [mode, setMode] = useState(defaultDiscountMode);
  const [taxRate, setTaxRate] = useState(defaultTaxRate);
  const [shipping, setShipping] = useState(defaultShipping);
  const [received, setReceived] = useState(defaultReceived);

  const discountAmt = round2(Math.min(subtotal, mode === "percent" ? (subtotal * discount) / 100 : discount));
  const taxable = subtotal - discountAmt;
  const tax = round2((taxable * taxRate) / 100);
  const total = round2(taxable + tax + shipping);
  const due = round2(total - received);
  const state = Math.abs(due) < 0.005 ? "paid" : due > 0 ? "due" : "credit";

  useEffect(() => {
    onChange?.({ discount: discountAmt, tax, total, due });
    // onChange identity is the caller's business; fire only when a figure changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discountAmt, tax, total, due]);

  const row = "flex min-h-10 items-center justify-between gap-4";
  const meta = {
    due: { label: "Amount due", icon: Clock, tone: "text-warning", chip: "bg-warning/15 text-warning", text: "Awaiting payment" },
    paid: { label: "Amount due", icon: CircleCheck, tone: "text-success", chip: "bg-success/15 text-success", text: "Paid in full" },
    credit: { label: "Credit balance", icon: CircleDollarSign, tone: "text-primary", chip: "bg-primary/15 text-primary", text: "Overpaid" },
  }[state];
  const Icon = meta.icon;

  return (
    <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-4 shadow-card", className)}>
      <dl className="text-sm">
        <div className={row}>
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd><Roll value={subtotal} currency={currency} stiffness={stiffness} /></dd>
        </div>
        <div className={row}>
          <dt className="flex items-center gap-2 text-muted-foreground">
            Discount
            {editable && (
              <span role="group" aria-label="Discount type" className="flex rounded-md bg-muted p-0.5 text-[11px]">
                {(["percent", "amount"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      setDiscount(0);
                    }}
                    className={cn("relative h-6 min-w-8 rounded px-1.5 font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", mode === m ? "text-foreground" : "text-muted-foreground")}
                  >
                    {mode === m && <motion.span layoutId="dt-mode" className="absolute inset-0 rounded bg-card shadow-card" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                    <span className="relative">{m === "percent" ? "%" : "$"}</span>
                  </button>
                ))}
              </span>
            )}
          </dt>
          <dd className="flex items-center gap-3">
            {editable && <Field label="Discount" value={discount} onValue={setDiscount} max={mode === "percent" ? 100 : subtotal} suffix={mode === "percent" ? "%" : undefined} />}
            <Roll value={-discountAmt} currency={currency} stiffness={stiffness} className="min-w-20 text-end text-success" />
          </dd>
        </div>
        <div className={row}>
          <dt className="text-muted-foreground">Tax</dt>
          <dd className="flex items-center gap-3">
            {editable && <Field label="Tax rate" value={taxRate} onValue={setTaxRate} max={100} suffix="%" />}
            <Roll value={tax} currency={currency} stiffness={stiffness} className="min-w-20 text-end" />
          </dd>
        </div>
        <div className={row}>
          <dt className="text-muted-foreground">Shipping</dt>
          <dd>{editable ? <Field label="Shipping" value={shipping} onValue={setShipping} /> : <Roll value={shipping} currency={currency} stiffness={stiffness} />}</dd>
        </div>
        <div className={cn(row, "mt-1 border-t pt-2 text-base font-semibold")}>
          <dt>Total</dt>
          <dd><Roll value={total} currency={currency} stiffness={stiffness} /></dd>
        </div>
        <div className={row}>
          <dt className="text-muted-foreground">Received</dt>
          <dd>{editable ? <Field label="Received" value={received} onValue={setReceived} step={50} /> : <Roll value={received} currency={currency} stiffness={stiffness} />}</dd>
        </div>
      </dl>
      <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-muted/70 p-3" aria-live="polite">
        <div>
          <p className="text-xs text-muted-foreground">{meta.label}</p>
          <Roll value={Math.abs(due)} currency={currency} stiffness={stiffness} className={cn("text-2xl font-semibold", meta.tone)} />
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={state}
            initial={{ opacity: 0, scale: 0.85, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -6 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", meta.chip)}
          >
            <Icon className="size-3.5" />
            {meta.text}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
