// Ticket: an event ticket with a perforated stub. Drag the stub outward and it
// strains against the perforation, tilting and stretching; pull past the tear
// distance and it rips free, tumbles away and the ticket stamps itself
// "Admitted". Short pulls spring back. Keyboard and screen-reader users get a
// real "Tear stub" button on the stub (Enter or Space tears it), and a Reset
// button afterwards. The stub sits at the inline end, so in RTL it is on the
// left and tears toward the left.

import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo, useReducedMotion } from "motion/react";
import { RotateCcw, Ticket as TicketIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type TicketProps = {
  event?: string;
  venue?: string;
  date?: string;
  seat?: string;
  holder?: string;
  /** How far the stub must be pulled before it tears, in px. */
  tearDistance?: number;
  /** How lively the stub springs back, 0 to 100. */
  bounce?: number;
  /** Corner radius in px. */
  corner?: number;
  onTear?: () => void;
  className?: string;
};

const NOTCH = 12;

export function Ticket({
  event = "Northern Lights Live",
  venue = "Harbor Pavilion",
  date = "Fri, Mar 14 · 8:00 PM",
  seat = "Sec B · Row 7 · Seat 12",
  holder = "Avery Chen",
  tearDistance = 70,
  bounce = 40,
  corner = 16,
  onTear,
  className,
}: TicketProps) {
  const root = useRef<HTMLDivElement>(null);
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  // Imperative animations ignore MotionConfig, so honour reduced motion here: jump instead of animating.
  const reduce = useReducedMotion();
  const motionOr = <T,>(o: T) => (reduce ? { type: false as const } : o);
  const [torn, setTorn] = useState(false);
  const x = useMotionValue(0);
  // Outward pull, 0..1 of the tear distance; the stub leans and the perforation glows as it strains.
  const strain = useTransform(x, (v) => Math.min(1, Math.max(0, (v * sign) / tearDistance)));
  const rotate = useTransform(strain, (s) => s * 9 * sign);
  const perfOpacity = useTransform(strain, [0, 1], [0.35, 1]);

  const tear = () => {
    if (torn) return;
    setTorn(true);
    onTear?.();
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const pulled = info.offset.x * sign;
    const flung = info.velocity.x * sign > 900 && pulled > tearDistance * 0.4;
    if (pulled >= tearDistance || flung) tear();
    else animate(x, 0, motionOr({ type: "spring", stiffness: 520, damping: 34 - bounce * 0.25 }));
  };
  const reset = () => {
    x.set(0);
    setTorn(false);
  };

  const notch = "absolute size-6 rounded-full bg-background";
  return (
    <div ref={root} className={cn("flex flex-col items-center gap-3", className)}>
      <div className="relative flex h-36 w-[19rem] select-none" style={{ filter: "drop-shadow(0 10px 18px oklch(0 0 0 / 0.14))" }}>
        {/* Main body */}
        <div className="relative flex min-w-0 flex-1 flex-col justify-between overflow-hidden border border-e-0 bg-card p-4" style={{ borderStartStartRadius: corner, borderEndStartRadius: corner }}>
          <div className="absolute inset-y-0 start-0 w-1.5 bg-primary" />
          <div className="ps-1.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{venue}</p>
            <p className="mt-1 text-base font-semibold leading-tight">{event}</p>
            <p className="mt-1 text-xs text-muted-foreground">{date}</p>
          </div>
          <div className="flex items-end justify-between ps-1.5">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Admit one</p>
              <p className="text-xs font-medium">{holder}</p>
            </div>
            <AnimatePresence>
              {torn && (
                <motion.span
                  initial={{ scale: 1.8, opacity: 0, rotate: -14 }}
                  animate={{ scale: 1, opacity: 1, rotate: -8 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 420, damping: 18 }}
                  className="rounded-md border-2 border-success px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-success"
                >
                  Admitted
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Perforation, with half-circle notches cut top and bottom */}
        <div className="relative w-0">
          <span className={cn(notch, "-top-3 -translate-x-1/2 rtl:translate-x-1/2")} style={{ insetInlineStart: 0 }} />
          <span className={cn(notch, "-bottom-3 -translate-x-1/2 rtl:translate-x-1/2")} style={{ insetInlineStart: 0 }} />
          <motion.span style={{ opacity: perfOpacity, top: NOTCH, bottom: NOTCH }} className="absolute start-0 w-0 border-s-2 border-dashed border-muted-foreground/60" />
        </div>

        {/* Stub */}
        <div className="relative w-24">
          <AnimatePresence initial={false}>
            {!torn ? (
              <motion.div
                key="stub"
                drag="x"
                dragDirectionLock
                dragConstraints={sign > 0 ? { left: 0, right: tearDistance * 1.6 } : { left: -tearDistance * 1.6, right: 0 }}
                dragElastic={0.08}
                dragMomentum={false}
                onDragEnd={onDragEnd}
                style={{ x, rotate, borderStartEndRadius: corner, borderEndEndRadius: corner, transformOrigin: sign > 0 ? "0% 100%" : "100% 100%" }}
                exit={{ x: 150 * sign, y: 90, rotate: 38 * sign, opacity: 0, transition: { type: "spring", stiffness: 140, damping: 16 } }}
                className="absolute inset-0 flex cursor-grab touch-pan-y flex-col items-center justify-center gap-1 border border-s-0 bg-card active:cursor-grabbing"
              >
                <TicketIcon className="size-5 text-primary" aria-hidden />
                <p dir="ltr" className="text-center text-[10px] font-medium leading-tight text-muted-foreground">{seat.split(" · ").map((s) => <span key={s} className="block">{s}</span>)}</p>
                <button
                  type="button"
                  onClick={tear}
                  className="-mb-2 flex h-10 items-center rounded-full px-2 text-[10px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  Tear stub
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
      <div className="flex h-10 items-center text-xs text-muted-foreground">
        {torn ? (
          <button type="button" onClick={reset} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <RotateCcw className="size-3.5" aria-hidden /> Reset ticket
          </button>
        ) : (
          <span>Pull the stub to check in</span>
        )}
      </div>
      <span className="sr-only" aria-live="polite">{torn ? `${event}: ticket admitted` : ""}</span>
    </div>
  );
}
