// Checkout stepper: cart → shipping → payment → done. A progress rail across
// the top fills toward the active stage, whose icon swells into a pill with
// its name. Each finished stage folds into a one-line summary row (with an
// Edit button) that slides up above the active panel, so the order builds up
// as you go. Paying shows a short processing state, then the receipt.
// Stages are an ordered list with aria-current="step"; choices are real radio
// inputs; the panel is a polite live region. The rail fills from the inline
// start, so it runs right to left in RTL.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { Check, CreditCard, LoaderCircle, PartyPopper, ShoppingBag, Truck, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type CheckoutItem = { name: string; detail: string; price: number; qty: number };
export type CheckoutOption = { id: string; label: string; detail: string; price?: number };

export type StepperCheckoutProps = {
  items?: CheckoutItem[];
  shippingOptions?: CheckoutOption[];
  paymentOptions?: CheckoutOption[];
  currency?: string;
  /** How lively the rail and panels land, 0 (none) to 100. */
  bounce?: number;
  /** Fold finished stages into summary rows above the panel. */
  summaries?: boolean;
  /** Thickness of the progress rail in px. */
  railThickness?: number;
  onComplete?: (order: { shipping: string; payment: string; total: number }) => void;
  className?: string;
};

const STAGES: { name: string; icon: LucideIcon }[] = [
  { name: "Cart", icon: ShoppingBag },
  { name: "Shipping", icon: Truck },
  { name: "Payment", icon: CreditCard },
  { name: "Done", icon: PartyPopper },
];

const DEFAULT_ITEMS: CheckoutItem[] = [
  { name: "Linen overshirt", detail: "Sand · M", price: 89, qty: 1 },
  { name: "Merino crew socks", detail: "Charcoal · 2 pack", price: 24, qty: 2 },
];
const DEFAULT_SHIPPING: CheckoutOption[] = [
  { id: "standard", label: "Standard", detail: "3–5 business days", price: 0 },
  { id: "express", label: "Express", detail: "Tomorrow by 6 pm", price: 12 },
];
const DEFAULT_PAYMENT: CheckoutOption[] = [
  { id: "visa", label: "Visa ending 4242", detail: "Expires 08/28" },
  { id: "wallet", label: "Wallet balance", detail: "Available instantly" },
];

export function StepperCheckout({
  items = DEFAULT_ITEMS,
  shippingOptions = DEFAULT_SHIPPING,
  paymentOptions = DEFAULT_PAYMENT,
  currency = "USD",
  bounce = 30,
  summaries = true,
  railThickness = 3,
  onComplete,
  className,
}: StepperCheckoutProps) {
  const [stage, setStage] = useState(0);
  const [shipping, setShipping] = useState(shippingOptions[0]?.id ?? "");
  const [payment, setPayment] = useState(paymentOptions[0]?.id ?? "");
  const [paying, setPaying] = useState(false);
  // Scope layout ids so two copies on one page never trade elements.
  const groupId = useId();
  const reduced = useReducedMotion();
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 34 - bounce * 0.2 };
  const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

  const subtotal = items.reduce((t, it) => t + it.price * it.qty, 0);
  const ship = shippingOptions.find((o) => o.id === shipping);
  const pay = paymentOptions.find((o) => o.id === payment);
  const total = subtotal + (ship?.price ?? 0);
  const count = items.reduce((t, it) => t + it.qty, 0);

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const next = () => {
    if (stage === 2) {
      setPaying(true);
      timer.current = window.setTimeout(() => {
        setPaying(false);
        setStage(3);
        onComplete?.({ shipping, payment, total });
      }, reduced ? 300 : 1200);
      return;
    }
    setStage((s) => Math.min(3, s + 1));
  };

  const summary = [
    `${count} items · ${money(subtotal)}`,
    `${ship?.label ?? ""} · ${ship?.price ? money(ship.price) : "Free"}`,
    pay?.label ?? "",
  ];

  const radio = (name: string, options: CheckoutOption[], value: string, set: (v: string) => void) => (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{name}</legend>
      {options.map((o) => (
        <label
          key={o.id}
          className={cn(
            "relative flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
            value === o.id ? "border-primary bg-accent/50" : "hover:bg-muted",
          )}
        >
          <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => set(o.id)} className="sr-only" />
          <span className={cn("flex size-4 items-center justify-center rounded-full border-2", value === o.id ? "border-primary" : "border-muted-foreground/40")}>
            {value === o.id && <motion.span layoutId={`${name}-dot`} className="size-2 rounded-full bg-primary" transition={spring} />}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium">{o.label}</span>
            <span className="text-xs text-muted-foreground">{o.detail}</span>
          </span>
          {o.price !== undefined && <span className="text-xs font-medium tabular-nums">{o.price ? money(o.price) : "Free"}</span>}
        </label>
      ))}
    </fieldset>
  );

  const panels = [
    <ul key="cart" className="flex flex-col gap-2">
      {items.map((it) => (
        <li key={it.name} className="flex items-center gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[linear-gradient(135deg,var(--chart-1),var(--chart-2))] text-xs font-semibold text-primary-foreground">
            {it.name.slice(0, 1)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{it.name}</span>
            <span className="text-xs text-muted-foreground">
              {it.detail} · ×{it.qty}
            </span>
          </span>
          <span className="text-sm tabular-nums">{money(it.price * it.qty)}</span>
        </li>
      ))}
    </ul>,
    radio("Shipping", shippingOptions, shipping, setShipping),
    radio("Payment", paymentOptions, payment, setPayment),
    <div key="done" className="flex flex-col items-center gap-2 py-2 text-center">
      <motion.span
        className="flex size-12 items-center justify-center rounded-full bg-success text-primary-foreground"
        initial={{ scale: 0.3 }}
        animate={{ scale: 1 }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 14 }}
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <motion.path d="M5 12.5 L10 17.5 L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : 0.15 }} />
        </svg>
      </motion.span>
      <p className="text-sm font-semibold">Order #20418 confirmed</p>
      <p className="text-xs text-muted-foreground">
        {money(total)} paid · arriving {ship?.detail.toLowerCase()}
      </p>
    </div>,
  ];

  return (
    <LayoutGroup id={groupId}>
      <div className={cn("flex w-full max-w-sm flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card", className)}>
        <div className="relative">
          <span aria-hidden className="absolute inset-x-4 top-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-muted" style={{ height: railThickness }}>
            <motion.span
              className="absolute inset-0 origin-left rounded-full bg-primary rtl:origin-right"
              initial={false}
              animate={{ scaleX: stage / (STAGES.length - 1) }}
              transition={spring}
            />
          </span>
          <ol className="relative flex items-center justify-between">
          {STAGES.map((s, i) => {
            const Icon = s.icon;
            const done = i < stage;
            const current = i === stage;
            return (
              <li key={s.name} aria-current={current ? "step" : undefined} className="relative z-10">
                <motion.span
                  layout
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 border-2 px-2 text-xs font-medium",
                    current ? "border-primary bg-primary text-primary-foreground" : done ? "border-primary bg-card text-primary" : "border-border bg-card text-muted-foreground",
                  )}
                  style={{ borderRadius: 999, minWidth: 36 }}
                  transition={spring}
                >
                  <motion.span layout="position" className="flex">
                    {done ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
                  </motion.span>
                  {current ? (
                    <motion.span layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.08 }}>
                      {s.name}
                    </motion.span>
                  ) : (
                    <span className="sr-only">{s.name}</span>
                  )}
                </motion.span>
              </li>
            );
          })}
          </ol>
        </div>

        {summaries && (
          <ul className="flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {STAGES.slice(0, Math.min(stage, 3)).map((s, i) => (
                <motion.li
                  key={s.name}
                  layout
                  className="flex items-center gap-2 overflow-hidden rounded-lg bg-muted px-3 text-xs"
                  initial={{ opacity: 0, height: 0, scale: 0.96 }}
                  animate={{ opacity: 1, height: 40, scale: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={spring}
                >
                  <Check className="size-3.5 shrink-0 text-success" aria-hidden />
                  <span className="w-16 shrink-0 font-medium">{s.name}</span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{summary[i]}</span>
                  {stage < 3 && (
                    <button
                      type="button"
                      disabled={paying}
                      onClick={() => setStage(i)}
                      className="-me-2 min-h-10 rounded-md px-2 font-medium text-primary hover:bg-card disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      Edit
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        <motion.div layout transition={spring} className="relative" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={stage}
              initial={{ opacity: 0, y: 12, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
              transition={reduced ? { duration: 0 } : { duration: 0.22 }}
            >
              {panels[stage]}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <motion.div layout transition={spring} className="flex items-center gap-2 border-t pt-3">
          {stage < 3 ? (
            <>
              <span className="flex flex-col">
                <span className="text-[11px] text-muted-foreground">Total</span>
                <span className="text-sm font-semibold tabular-nums">{money(total)}</span>
              </span>
              <span className="flex-1" />
              {stage > 0 && (
                <button
                  type="button"
                  disabled={paying}
                  onClick={() => setStage((s) => s - 1)}
                  className="h-10 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  Back
                </button>
              )}
              <motion.button
                layout
                type="button"
                disabled={paying}
                onClick={next}
                transition={spring}
                style={{ borderRadius: 10 }}
                className="flex h-10 items-center gap-2 bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card active:scale-[0.97] disabled:opacity-80 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {paying && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />}
                <motion.span layout="position">{paying ? "Processing" : stage === 2 ? `Pay ${money(total)}` : "Continue"}</motion.span>
              </motion.button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setStage(0)}
              className="h-10 w-full rounded-lg border text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Start a new order
            </button>
          )}
        </motion.div>
      </div>
    </LayoutGroup>
  );
}
