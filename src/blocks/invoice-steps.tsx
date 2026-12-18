// Invoice steps: write an invoice in four stages — who it's for, the lines,
// the terms, then review and issue. A rail across the top fills toward the
// active stage, and that stage's name swells into the pill. The panel slides
// in from the direction you're moving. The total stays on screen and updates
// as quantities change. Back and the finished pills return to an earlier
// stage. Issuing names the invoice in a polite live region. Money stays
// left-to-right. The rail grows from the inline start, so it mirrors in RTL.

import { useId, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { Building2, Check, FileText, List, Send, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type InvoiceCustomer = { id: string; name: string; place: string };
export type InvoiceLine = { id: string; name: string; unit: string; price: number; qty: number };

export type InvoiceStepsProps = {
  customers?: InvoiceCustomer[];
  lines?: InvoiceLine[];
  /** Tax added on the review step, in percent. */
  taxRate?: number;
  currency?: string;
  /** How lively the rail and the panels land, 0 (none) to 100. */
  bounce?: number;
  onIssue?: (invoice: { number: string; customerId: string; total: number; terms: number }) => void;
  className?: string;
};

const STAGES: { name: string; icon: LucideIcon }[] = [
  { name: "Customer", icon: Building2 },
  { name: "Lines", icon: List },
  { name: "Terms", icon: FileText },
  { name: "Issue", icon: Send },
];

const CUSTOMERS: InvoiceCustomer[] = [
  { id: "harbor", name: "Harbor Lofts", place: "Leeds" },
  { id: "westbrook", name: "Westbrook Builders", place: "Manchester" },
  { id: "linden", name: "Linden Street", place: "York" },
  { id: "northline", name: "Northline Metals", place: "Sheffield" },
];

const LINES: InvoiceLine[] = [
  { id: "board", name: "Gypsum board 12.5 mm", unit: "sheet", price: 14.5, qty: 40 },
  { id: "stud", name: "Stud 60 mm", unit: "pc", price: 6.2, qty: 24 },
  { id: "compound", name: "Joint compound", unit: "bag", price: 18, qty: 8 },
];

const TERMS = [14, 30, 45] as const;

export function InvoiceSteps({
  customers = CUSTOMERS,
  lines: seed = LINES,
  taxRate = 20,
  currency = "USD",
  bounce = 28,
  onIssue,
  className,
}: InvoiceStepsProps) {
  const reduced = useReducedMotion();
  const groupId = useId();
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: Math.max(18, 36 - bounce * 0.16) };
  const [stage, setStage] = useState(0);
  const [dir, setDir] = useState(1);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [rows, setRows] = useState(seed);
  const [terms, setTerms] = useState<(typeof TERMS)[number]>(30);
  const [issued, setIssued] = useState("");

  const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency });
  const customer = customers.find((c) => c.id === customerId) ?? customers[0];
  const subtotal = rows.reduce((sum, row) => sum + row.price * row.qty, 0);
  const tax = Math.round(subtotal * taxRate) / 100;
  const total = subtotal + tax;

  const go = (next: number) => {
    setDir(next > stage ? 1 : -1);
    setStage(next);
  };
  const setQty = (id: string, qty: number) => {
    setRows((list) => list.map((row) => (row.id === id ? { ...row, qty: Math.max(1, qty) } : row)));
  };
  const issue = () => {
    if (issued || !customer) return;
    const number = "INV-2049";
    setIssued(number);
    onIssue?.({ number, customerId: customer.id, total, terms });
  };

  return (
    <LayoutGroup id={groupId}>
      <div className={cn("flex w-full max-w-md flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card", className)}>
        <div className="relative">
          <span aria-hidden className="absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 overflow-hidden rounded-full bg-muted">
            <motion.span className="absolute inset-0 origin-left rounded-full bg-primary rtl:origin-right" initial={false} animate={{ scaleX: stage / (STAGES.length - 1) }} transition={spring} />
          </span>
          <ol className="relative flex items-center justify-between">
            {STAGES.map((step, index) => {
              const Icon = step.icon;
              const done = index < stage;
              const current = index === stage;
              return (
                <li key={step.name} aria-current={current ? "step" : undefined} className="relative z-10">
                  <button
                    type="button"
                    disabled={index > stage}
                    onClick={() => index < stage && go(index)}
                    aria-label={current ? step.name : done ? `Edit ${step.name}` : step.name}
                    className={cn(
                      "flex h-9 items-center justify-center gap-1.5 rounded-full border-2 px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      current ? "border-primary bg-primary text-primary-foreground" : done ? "border-primary bg-card text-primary" : "cursor-default border-border bg-card text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="size-4" /> : <Icon className="size-4" />}
                    {current && <span>{step.name}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={stage}
            custom={dir}
            initial={reduced ? false : { opacity: 0, x: dir * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: dir * -28 }}
            transition={spring}
            role="region"
            aria-label={STAGES[stage]?.name}
          >
            {stage === 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Bill to</legend>
                {customers.map((item) => {
                  const on = item.id === customerId;
                  return (
                    <label key={item.id} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", on ? "border-primary bg-accent/40" : "hover:bg-muted")}>
                      <input type="radio" name={`${groupId}-customer`} value={item.id} checked={on} onChange={() => setCustomerId(item.id)} className="sr-only" />
                      <span className={cn("flex size-4 items-center justify-center rounded-full border-2", on ? "border-primary" : "border-muted-foreground/40")}>
                        {on && <span className="size-2 rounded-full bg-primary" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.name}</span>
                        <span className="block text-xs text-muted-foreground">{item.place}</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            )}
            {stage === 1 && (
              <ul className="flex flex-col gap-2">
                {rows.map((row) => (
                  <li key={row.id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{row.name}</span>
                      <span className="block text-xs text-muted-foreground tabular-nums" dir="ltr">{money(row.price)} / {row.unit}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <button type="button" aria-label={`Fewer ${row.name}`} onClick={() => setQty(row.id, row.qty - 1)} className="flex size-8 items-center justify-center rounded-lg border text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">−</button>
                      <span className="w-8 text-center text-sm font-medium tabular-nums" aria-live="polite">{row.qty}</span>
                      <button type="button" aria-label={`More ${row.name}`} onClick={() => setQty(row.id, row.qty + 1)} className="flex size-8 items-center justify-center rounded-lg border text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">+</button>
                    </span>
                    <span className="w-20 text-end text-sm font-medium tabular-nums" dir="ltr">{money(row.price * row.qty)}</span>
                  </li>
                ))}
              </ul>
            )}
            {stage === 2 && (
              <fieldset className="flex flex-col gap-3">
                <legend className="text-sm font-medium">Payment terms</legend>
                <div className="flex gap-1 rounded-full bg-muted p-1">
                  {TERMS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      aria-pressed={terms === days}
                      onClick={() => setTerms(days)}
                      className={cn("h-9 flex-1 rounded-full text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", terms === days ? "bg-card text-foreground shadow-card" : "text-muted-foreground")}
                    >
                      Net {days}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Due {terms} days after the invoice is issued. Tax is {taxRate}%.</p>
              </fieldset>
            )}
            {stage === 3 && (
              <div className="flex flex-col gap-3">
                {issued ? (
                  <div className="flex flex-col items-center gap-2 py-3 text-center">
                    <span className="flex size-12 items-center justify-center rounded-full bg-success text-primary-foreground">
                      <Check className="size-6" />
                    </span>
                    <p className="text-sm font-semibold">{issued} issued</p>
                    <p className="text-xs text-muted-foreground">{customer?.name} · due in {terms} days</p>
                  </div>
                ) : (
                  <>
                    <dl className="flex flex-col gap-1.5 text-sm">
                      <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Bill to</dt><dd className="font-medium">{customer?.name}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Lines</dt><dd className="tabular-nums">{rows.length}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Terms</dt><dd>Net {terms}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums" dir="ltr">{money(subtotal)}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Tax {taxRate}%</dt><dd className="tabular-nums" dir="ltr">{money(tax)}</dd></div>
                    </dl>
                    <button type="button" onClick={issue} className="h-10 rounded-full bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      Issue invoice
                    </button>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3 border-t pt-3">
          <button type="button" onClick={() => go(stage - 1)} disabled={stage === 0} className="h-9 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            Back
          </button>
          <p className="text-sm font-semibold tabular-nums" dir="ltr">
            <span className="sr-only">Total </span>{money(total)}
          </p>
          {stage < 3 ? (
            <button type="button" onClick={() => go(stage + 1)} className="h-9 rounded-full bg-foreground px-3 text-sm font-medium text-background focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Continue
            </button>
          ) : (
            <span className="w-16" />
          )}
        </div>
        <p role="status" className="sr-only">{issued ? `${issued} issued to ${customer?.name}` : ""}</p>
      </div>
    </LayoutGroup>
  );
}
