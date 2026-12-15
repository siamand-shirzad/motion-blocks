// Billing card: the payment card on file, drawn as a real card. Press it and
// it flips over in 3D (with a little overshoot) to show the back: the
// signature strip with the masked security code and the billing address.
// Press again to flip it back. Below it, a Freeze switch frosts the card
// over and stamps it "Frozen". The card is a button with aria-pressed and a
// label that says which side is up; the switch is a real role="switch".
// Card numbers stay left-to-right in RTL; the flip direction mirrors so the
// card turns toward the reading direction. With reduced motion the app's
// MotionConfig makes the flip an instant switch between the two faces.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Nfc, Snowflake } from "lucide-react";

import { cn } from "@/lib/cn";

export type BillingCardProps = {
  holder?: string;
  last4?: string;
  expires?: string;
  brand?: string;
  address?: string[];
  /** Flip around the vertical (y) or horizontal (x) axis. */
  axis?: "y" | "x";
  /** Overshoot when the card lands, 0–100. */
  bounce?: number;
  /** Show a moving sheen on the face. */
  sheen?: boolean;
  defaultFrozen?: boolean;
  onFrozenChange?: (frozen: boolean) => void;
  className?: string;
};

export function BillingCard({
  holder = "Avery Chen",
  last4 = "4821",
  expires = "09/29",
  brand = "Northwind",
  address = ["221 Harbor Lane, Apt 4", "Portland, OR 97209"],
  axis = "y",
  bounce = 35,
  sheen = true,
  defaultFrozen = false,
  onFrozenChange,
  className,
}: BillingCardProps) {
  const [back, setBack] = useState(false);
  const [frozen, setFrozen] = useState(defaultFrozen);
  const wrap = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useEffect(() => {
    if (wrap.current) setRtl(getComputedStyle(wrap.current).direction === "rtl");
  }, []);

  const turn = back ? (rtl ? -180 : 180) : 0;
  const rotate = axis === "y" ? { rotateY: turn } : { rotateX: back ? -180 : 0 };
  const face = "absolute inset-0 overflow-hidden rounded-2xl [backface-visibility:hidden]";
  const flipped = axis === "y" ? "[transform:rotateY(180deg)]" : "[transform:rotateX(180deg)]";

  return (
    <div ref={wrap} className={cn("flex w-72 max-w-full flex-col items-center gap-3", className)}>
      <button
        type="button"
        aria-pressed={back}
        aria-label={back ? `Card back, billing address ${address.join(", ")}. Press to show the front` : `${brand} card ending ${last4}, expires ${expires}. Press to show the back`}
        onClick={() => setBack((b) => !b)}
        className="group relative aspect-[1.586] w-full rounded-2xl outline-none [perspective:900px] focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <motion.div
          className="relative size-full [transform-style:preserve-3d]"
          initial={false}
          animate={rotate}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 170, damping: 22 - bounce * 0.12 }}
        >
          {/* Front */}
          <div className={cn(face, "p-4 text-start text-primary-foreground shadow-raised transition-[filter] duration-500", frozen && "saturate-[0.2]")} style={{ background: "linear-gradient(135deg, var(--primary), var(--chart-4))" }}>
            {sheen && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -start-1/2 w-1/2 -skew-x-12 opacity-0 transition-[inset-inline-start,opacity] duration-700 group-hover:start-full group-hover:opacity-100"
                style={{ background: "linear-gradient(90deg, transparent, color-mix(in oklch, var(--primary-foreground) 30%, transparent), transparent)" }}
              />
            )}
            <div className="flex items-start justify-between">
              <span className="text-sm font-semibold tracking-wide">{brand}</span>
              <Nfc className="size-5 opacity-80" aria-hidden />
            </div>
            <span aria-hidden className="mt-3 block h-7 w-9 rounded-md" style={{ background: "linear-gradient(135deg, var(--warning), color-mix(in oklch, var(--warning) 60%, var(--card)))" }} />
            <p dir="ltr" className="mt-3 text-start font-mono text-base tracking-[0.18em] tabular-nums">•••• •••• •••• {last4}</p>
            <div className="mt-2 flex items-end justify-between text-[11px]">
              <span className="truncate uppercase tracking-wider opacity-90">{holder}</span>
              <span dir="ltr" className="tabular-nums opacity-90">{expires}</span>
            </div>
          </div>
          {/* Back */}
          <div className={cn(face, flipped, "bg-muted text-start text-foreground shadow-raised")}>
            <div className="mt-5 h-9 bg-foreground/85" />
            <div className="mx-4 mt-3 flex items-center gap-2">
              <div className="h-8 flex-1 rounded bg-card" style={{ backgroundImage: "repeating-linear-gradient(-45deg, var(--muted) 0 4px, transparent 4px 8px)" }} />
              <span dir="ltr" className="flex h-8 items-center rounded bg-card px-2 font-mono text-sm tabular-nums">•••</span>
            </div>
            <div className="mx-4 mt-3 text-[11px] leading-snug">
              <p className="text-muted-foreground">Billing address</p>
              {address.map((l) => (
                <p key={l} className="truncate font-medium">{l}</p>
              ))}
            </div>
          </div>
        </motion.div>
        <AnimatePresence>
          {frozen && (
            <motion.span
              aria-hidden
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-card/30 backdrop-blur-[2px]"
            >
              <motion.span
                initial={{ scale: 0.4, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.1 }}
                className="flex items-center gap-1.5 rounded-full bg-card/90 px-3 py-1 text-xs font-semibold text-foreground shadow-card"
              >
                <Snowflake className="size-3.5 text-chart-2" /> Frozen
              </motion.span>
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <div className="flex w-full items-center justify-between rounded-xl border bg-card py-1 ps-3 pe-1 shadow-card">
        <div className="min-w-0">
          <p className="text-sm font-medium">Freeze card</p>
          <p className="truncate text-[11px] text-muted-foreground">{frozen ? "Payments are paused" : "Default for billing"}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={frozen}
          aria-label="Freeze card"
          onClick={() => {
            setFrozen(!frozen);
            onFrozenChange?.(!frozen);
          }}
          className="flex h-10 w-14 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className={cn("flex h-6 w-10 items-center rounded-full p-0.5 transition-colors", frozen ? "justify-end bg-chart-2" : "justify-start bg-input")}>
            <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className="size-5 rounded-full bg-card shadow-card" />
          </span>
        </button>
      </div>
    </div>
  );
}
