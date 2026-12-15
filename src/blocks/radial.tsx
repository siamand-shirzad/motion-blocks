// Radial: a round action button that fans its actions out along an arc when
// pressed. Each action springs out from under the button to its place on the
// arc, one after another, and a label floats up when you hover or focus it; the
// + turns into an ×. A soft disc grows behind the arc to separate it from the
// page. Pressing an action or anywhere outside folds them back in reverse.
// Accessibility: the button has aria-haspopup="menu" and aria-expanded; the
// actions are role="menuitem" buttons with names. ← → move along the arc
// (mirrored in RTL), ↑ ↓ too, Escape closes and returns focus.

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type RadialAction = { label: string; icon: ComponentType<{ className?: string }>; onSelect?: () => void };

export type RadialProps = {
  actions?: RadialAction[];
  label?: string;
  /** Distance from the button's centre to each action, in px. */
  radius?: number;
  /** Width of the arc in degrees (180 is a half circle). */
  spread?: number;
  /** Delay between actions as they fan out, in ms. */
  stagger?: number;
  /** Which way the arc opens. */
  direction?: "up" | "down";
  className?: string;
};

export function Radial({ actions = [], label = "Quick actions", radius = 84, spread = 160, stagger = 35, direction = "up", className }: RadialProps) {
  const [open, setOpen] = useState(false);
  const [hot, setHot] = useState<number | null>(null);
  const [rtl, setRtl] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const n = actions.length;
  // Angles run from the inline start to the inline end of the arc.
  const pos = (i: number) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const deg = -spread / 2 + t * spread; // 0 = straight up
    const rad = (deg * Math.PI) / 180;
    const x = Math.sin(rad) * radius * (rtl ? -1 : 1);
    const y = -Math.cos(rad) * radius * (direction === "up" ? 1 : -1);
    return { x, y };
  };

  const close = (refocus = true) => {
    setOpen(false);
    setHot(null);
    if (refocus) main.current?.focus();
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    const at = items.current.findIndex((el) => el === document.activeElement);
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    let next = -1;
    if (e.key === fwd || e.key === "ArrowDown") next = at < 0 ? 0 : (at + 1) % n;
    else if (e.key === back || e.key === "ArrowUp") next = at < 0 ? n - 1 : (at - 1 + n) % n;
    else if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (next < 0) return;
    e.preventDefault();
    items.current[next]?.focus();
  };

  const s = stagger / 1000;
  return (
    <div ref={root} onKeyDown={onKey} className={cn("relative inline-flex size-14 items-center justify-center", className)}>
      {/* Backdrop disc that frames the arc. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute rounded-full bg-card/80 ring-1 ring-border backdrop-blur-sm"
        style={{ width: radius * 2 + 64, height: radius * 2 + 64 }}
        initial={false}
        animate={{ scale: open ? 1 : 0.2, opacity: open ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
      />
      <AnimatePresence>
        {open && (
          <div role="menu" aria-label={label} className="absolute inset-0">
            {actions.map((a, i) => {
              const { x, y } = pos(i);
              const Icon = a.icon;
              return (
                <motion.div
                  key={a.label}
                  className="absolute top-1/2 left-1/2 -mt-6 -ml-6"
                  initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
                  animate={{ x, y, scale: 1, opacity: 1, transition: { type: "spring", stiffness: 420, damping: 22, delay: i * s } }}
                  exit={{ x: 0, y: 0, scale: 0.3, opacity: 0, transition: { duration: 0.18, delay: (n - 1 - i) * s * 0.5 } }}
                >
                  <motion.button
                    ref={(el) => {
                      items.current[i] = el;
                    }}
                    type="button"
                    role="menuitem"
                    aria-label={a.label}
                    onClick={() => {
                      a.onSelect?.();
                      close();
                    }}
                    onPointerEnter={() => setHot(i)}
                    onPointerLeave={() => setHot((h) => (h === i ? null : h))}
                    onFocus={() => setHot(i)}
                    onBlur={() => setHot((h) => (h === i ? null : h))}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.9 }}
                    className="flex size-12 items-center justify-center rounded-full border bg-card text-foreground shadow-raised transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Icon className="size-5" />
                  </motion.button>
                  <AnimatePresence>
                    {hot === i && (
                      <motion.span
                        aria-hidden
                        initial={{ opacity: 0, y: direction === "up" ? 4 : -4, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.14 }}
                        className={cn(
                          "pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium whitespace-nowrap text-background",
                          direction === "up" ? "bottom-full mb-1.5" : "top-full mt-1.5",
                        )}
                      >
                        {a.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        )}
      </AnimatePresence>
      <motion.button
        ref={main}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={open ? `Close ${label.toLowerCase()}` : label}
        onClick={(e) => {
          if (open) close(false);
          else {
            setOpen(true);
            // From the keyboard (detail 0), move focus onto the first action.
            if (e.detail === 0) requestAnimationFrame(() => items.current[0]?.focus({ preventScroll: true }));
          }
        }}
        whileTap={{ scale: 0.9 }}
        className="relative z-10 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <motion.span animate={{ rotate: open ? 135 : 0 }} transition={{ type: "spring", stiffness: 380, damping: 20 }} className="inline-flex">
          <Plus className="size-6" strokeWidth={2.4} />
        </motion.span>
      </motion.button>
    </div>
  );
}
