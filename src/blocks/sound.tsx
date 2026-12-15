// Sound toggle: a speaker that draws its sound waves out one after another
// when you turn it on, and pulls them back in (as a slash strikes through)
// when you mute it. A soft ring ripples out each time sound comes back. The
// pill beside the icon resizes on a spring as its label changes. It is a real
// <button role="switch"> with aria-checked; M toggles it too while focused.
// The speaker faces the inline end, so it mirrors in RTL.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type SoundProps = {
  on?: boolean;
  defaultOn?: boolean;
  onChange?: (on: boolean) => void;
  /** Number of waves drawn, 1 to 3. */
  waves?: number;
  /** Delay between waves as they draw, in ms. */
  stagger?: number;
  /** How lively the button reacts, 0 (none) to 100. */
  bounce?: number;
  /** Show the "Sound on / Muted" label beside the icon. */
  showLabel?: boolean;
  className?: string;
};

const ARCS = ["M15.5 9.2a4 4 0 0 1 0 5.6", "M18.4 6.6a8 8 0 0 1 0 10.8", "M21.2 4a12 12 0 0 1 0 16"];

export function Sound({ on: controlled, defaultOn = true, onChange, waves = 3, stagger = 70, bounce = 45, showLabel = true, className }: SoundProps) {
  const [inner, setInner] = useState(defaultOn);
  const on = controlled ?? inner;
  const [pulse, setPulse] = useState(0);
  const toggle = () => {
    if (!on) setPulse((p) => p + 1);
    setInner(!on);
    onChange?.(!on);
  };
  const count = Math.max(1, Math.min(3, Math.round(waves)));
  const spring = { type: "spring" as const, stiffness: 420, damping: 28 - bounce * 0.2 };

  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Sound"
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key.toLowerCase() === "m") toggle();
      }}
      layout
      whileTap={{ scale: 0.92 }}
      transition={spring}
      className={cn(
        "relative flex h-12 min-w-12 items-center gap-2 rounded-full border bg-card ps-3 pe-3 shadow-card transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        on ? "text-foreground" : "text-muted-foreground",
        showLabel && "pe-4",
        className,
      )}
    >
      {/* Ripple when sound returns. */}
      <AnimatePresence>
        {pulse > 0 && on && (
          <motion.span
            key={pulse}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary"
            initial={{ opacity: 0.6, scale: 1 }}
            animate={{ opacity: 0, scale: 1.35 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      <motion.svg
        layout="position"
        aria-hidden
        viewBox="0 0 24 24"
        className="size-6 shrink-0 rtl:-scale-x-100"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ rotate: on ? 0 : -6 }}
        transition={spring}
      >
        <path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z" fill="currentColor" fillOpacity={on ? 0.15 : 0} />
        {ARCS.slice(0, count).map((d, i) => (
          <motion.path
            key={d}
            d={d}
            initial={false}
            animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
            transition={{
              pathLength: { ...spring, delay: on ? (i * stagger) / 1000 : ((count - 1 - i) * stagger * 0.5) / 1000 },
              opacity: { duration: 0.15, delay: on ? (i * stagger) / 1000 : ((count - 1 - i) * stagger * 0.5 + 80) / 1000 },
            }}
          />
        ))}
        {/* The mute slash. */}
        <motion.path
          d="M16 9l6 6M22 9l-6 6"
          initial={false}
          animate={{ pathLength: on ? 0 : 1, opacity: on ? 0 : 1 }}
          transition={{ ...spring, delay: on ? 0 : 0.08 }}
        />
      </motion.svg>

      {showLabel && (
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={on ? "on" : "off"}
            layout="position"
            className="whitespace-nowrap text-sm font-medium"
            initial={{ opacity: 0, y: on ? 8 : -8, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: on ? -8 : 8, filter: "blur(3px)" }}
            transition={{ duration: 0.2 }}
          >
            {on ? "Sound on" : "Muted"}
          </motion.span>
        </AnimatePresence>
      )}
    </motion.button>
  );
}
