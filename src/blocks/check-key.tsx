// Check key: a checkbox built like a mechanical keycap. Press it and the cap
// travels down onto its base with a springy return; when checked it stays
// partly sunk, tints to the primary colour and a tick draws itself on the
// cap. It is a real role="checkbox" button with its label, so Space and
// Enter toggle it and the cap moves for keyboard presses too.

import { useId, useState } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type CheckKeyProps = {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
  description?: string;
  /** How far the cap travels, in px. */
  depth?: number;
  /** Corner radius of the cap, in px. */
  corner?: number;
  /** How lively the cap springs back, 0 (none) to 100. */
  bounce?: number;
  disabled?: boolean;
  className?: string;
};

const CAP = 44;

export function CheckKey({ checked: controlled, defaultChecked = false, onChange, label = "Enable", description, depth = 6, corner = 10, bounce = 50, disabled, className }: CheckKeyProps) {
  const [inner, setInner] = useState(defaultChecked);
  const checked = controlled ?? inner;
  const [down, setDown] = useState(false);
  const id = useId();

  const toggle = () => {
    if (disabled) return;
    setInner(!checked);
    onChange?.(!checked);
  };

  const travel = down ? depth : checked ? depth * 0.5 : 0;
  return (
    <div className={cn("flex items-center gap-3", disabled && "opacity-50", className)}>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={description ? `${id}-d` : undefined}
        disabled={disabled}
        onClick={toggle}
        onPointerDown={() => setDown(true)}
        onPointerUp={() => setDown(false)}
        onPointerLeave={() => setDown(false)}
        onPointerCancel={() => setDown(false)}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) setDown(true);
        }}
        onKeyUp={() => setDown(false)}
        onBlur={() => setDown(false)}
        className="group relative shrink-0 touch-manipulation select-none focus-visible:outline-none"
        style={{ width: CAP, height: CAP + depth, borderRadius: corner }}
      >
        {/* The base: the sides of the key you see below the cap. */}
        <span
          aria-hidden
          className={cn("absolute inset-x-0 bottom-0 border transition-colors duration-200", checked ? "border-primary bg-primary" : "bg-input")}
          style={{ top: depth, borderRadius: corner, filter: checked ? "brightness(0.8)" : undefined }}
        />
        <motion.span
          aria-hidden
          className={cn(
            "absolute inset-x-0 top-0 flex items-center justify-center border transition-colors duration-200 group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50",
            checked ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground",
          )}
          style={{ height: CAP, borderRadius: corner }}
          initial={false}
          animate={{ y: travel }}
          transition={{ type: "spring", stiffness: down ? 900 : 520, damping: down ? 40 : 12 + (100 - bounce) * 0.2 }}
        >
          {/* A soft top highlight makes the cap read as slightly domed. */}
          <span className="absolute inset-x-1 top-0.5 h-1/2 rounded-[inherit] bg-linear-to-b from-background/25 to-transparent" />
          <svg viewBox="0 0 24 24" className="relative size-5" fill="none" stroke="currentColor" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round">
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              initial={false}
              animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
              transition={{ pathLength: { duration: 0.28, delay: checked ? 0.06 : 0, ease: "easeOut" }, opacity: { duration: 0.1 } }}
            />
          </svg>
        </motion.span>
      </button>
      {/* Clicking the text toggles too, like a <label>; the button stays the keyboard target. */}
      <div className={cn("min-w-0 text-sm", !disabled && "cursor-pointer")} onClick={toggle}>
        <p id={`${id}-l`} className="font-medium">{label}</p>
        {description && (
          <p id={`${id}-d`} className="text-xs text-muted-foreground">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
