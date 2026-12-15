// Radial pop-out: hover a person's avatar and a ring of quick actions pops out
// all around it. The actions spiral into orbit (they swing round as they fly
// out from behind the avatar), the one under the pointer swells while its
// neighbours lean away, and a label names it. Moving off folds the ring back in
// after a short grace period, so crossing the gap between avatar and ring is
// forgiving.
// Hover is never the only way in: focusing the avatar or tapping it opens the
// ring too, Tab walks the actions, Escape closes and returns focus. The avatar
// is a button with aria-expanded; the actions are a labelled group of buttons.

import { useEffect, useRef, useState, type ComponentType } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type PopOutAction = { label: string; icon: ComponentType<{ className?: string }>; onSelect?: () => void };

export type RadialPopOutProps = {
  actions?: PopOutAction[];
  /** Name of the person or thing in the middle. */
  name?: string;
  /** Text drawn in the middle (initials). */
  initials?: string;
  /** Distance from the centre to each action, in px. */
  radius?: number;
  /** How far the actions swing round as they fly out, in degrees. */
  spin?: number;
  /** Delay between actions, in ms. */
  stagger?: number;
  className?: string;
};

const CLOSE_GRACE_MS = 180;

export function RadialPopOut({ actions = [], name = "Profile", initials = "AT", radius = 66, spin = 90, stagger = 30, className }: RadialPopOutProps) {
  const [open, setOpen] = useState(false);
  const [hot, setHot] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const center = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const lastPointer = useRef("mouse");

  const show = () => {
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setOpen(false);
      setHot(null);
    }, CLOSE_GRACE_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const n = actions.length;
  const angleOf = (i: number) => (i / n) * 360 - 90; // first action at 12 o'clock
  const s = stagger / 1000;

  return (
    <div
      ref={root}
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: radius * 2 + 56, height: radius * 2 + 56 }}
      onPointerEnter={(e) => e.pointerType === "mouse" && show()}
      onPointerLeave={(e) => e.pointerType === "mouse" && hideSoon()}
      onFocus={(e) => {
        // Keyboard focus opens the ring; a press is handled by the click below.
        if ((e.target as HTMLElement).matches(":focus-visible")) show();
      }}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) hideSoon();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          setOpen(false);
          center.current?.focus();
        }
      }}
    >
      {/* Faint orbit track. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute rounded-full border border-dashed border-border"
        style={{ width: radius * 2, height: radius * 2 }}
        initial={false}
        animate={{ scale: open ? 1 : 0.5, opacity: open ? 1 : 0, rotate: open ? 0 : -spin }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
      />

      <AnimatePresence>
        {open && (
          <div role="group" aria-label={`Actions for ${name}`} className="absolute inset-0">
            {actions.map((a, i) => {
              const Icon = a.icon;
              const angle = angleOf(i);
              // Neighbours of the hot action lean away from it along the orbit.
              let lean = 0;
              if (hot !== null && hot !== i) {
                const diff = ((i - hot + n + n / 2) % n) - n / 2;
                if (Math.abs(diff) === 1) lean = diff * 7;
              }
              const at = ((angle + lean) * Math.PI) / 180;
              const from = ((angle - spin) * Math.PI) / 180;
              return (
                <motion.div
                  key={a.label}
                  className="absolute top-1/2 left-1/2 -mt-5 -ml-5"
                  initial={{ x: Math.cos(from) * radius * 0.2, y: Math.sin(from) * radius * 0.2, scale: 0.2, opacity: 0 }}
                  animate={{
                    x: Math.cos(at) * radius,
                    y: Math.sin(at) * radius,
                    scale: hot === i ? 1.22 : 1,
                    opacity: 1,
                    transition: { type: "spring", stiffness: 380, damping: 22, delay: hot === null ? i * s : 0 },
                  }}
                  exit={{ x: Math.cos(from) * radius * 0.2, y: Math.sin(from) * radius * 0.2, scale: 0.2, opacity: 0, transition: { duration: 0.18, delay: (n - 1 - i) * s * 0.4 } }}
                >
                  <button
                    type="button"
                    aria-label={a.label}
                    onClick={() => {
                      a.onSelect?.();
                      setOpen(false);
                      center.current?.focus();
                    }}
                    onPointerEnter={() => setHot(i)}
                    onPointerLeave={() => setHot((h) => (h === i ? null : h))}
                    onFocus={() => setHot(i)}
                    className={cn(
                      "flex size-10 items-center justify-center rounded-full border bg-card shadow-raised transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      hot === i ? "text-primary" : "text-foreground",
                    )}
                  >
                    <Icon className="size-[18px]" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </AnimatePresence>

      <motion.button
        ref={center}
        type="button"
        aria-expanded={open}
        aria-label={`${name}, show actions`}
        onPointerDown={(e) => (lastPointer.current = e.pointerType)}
        onClick={(e) => {
          // A mouse already opened it by hovering; touch and keyboard toggle.
          if (lastPointer.current === "mouse" && e.detail > 0) show();
          else if (open) setOpen(false);
          else show();
        }}
        animate={{ scale: open ? 0.92 : 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
        className="relative z-10 flex size-16 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground shadow-raised ring-4 ring-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {initials}
      </motion.button>

      <AnimatePresence>
        {open && hot !== null && actions[hot] && (
          <motion.span
            key="label"
            aria-hidden
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none absolute -bottom-1 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium whitespace-nowrap text-background"
          >
            {actions[hot].label}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
