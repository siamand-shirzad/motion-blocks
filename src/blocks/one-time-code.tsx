// One-time code: a verification-code field that looks like separate boxes
// but is ONE text input laid over them (transparent text and caret), so
// paste, SMS autofill (autocomplete="one-time-code"), backspace and screen
// readers all behave as for any input. Each digit pops into its box, a
// blinking caret marks the next one, and the status prop drives the ending:
// "error" shakes the row and tints it red, "success" ripples a green wave
// across the boxes. Persian and Arabic digits are accepted and stored as
// Latin. Codes are always shown left-to-right, also in RTL pages.

import { useEffect, useState } from "react";
import { motion, useAnimationControls } from "motion/react";

import { cn } from "@/lib/cn";

export type OneTimeCodeStatus = "idle" | "error" | "success";

export type OneTimeCodeProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Called once each time the code becomes full. */
  onComplete?: (code: string) => void;
  length?: 4 | 6;
  /** "error" shakes the boxes and turns them red; "success" turns them green. */
  status?: OneTimeCodeStatus;
  /** How lively a digit pops in, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius of each box in px. */
  corner?: number;
  label?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  className?: string;
};

/** Persian (U+06F0) and Arabic-Indic (U+0660) digits to Latin. */
const toLatinDigits = (s: string) =>
  s.replace(/[۰-۹٠-٩]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));

export function OneTimeCode({
  value: controlled,
  defaultValue = "",
  onChange,
  onComplete,
  length = 6,
  status = "idle",
  bounce = 50,
  corner = 12,
  label = "Verification code",
  disabled,
  autoFocus,
  name,
  className,
}: OneTimeCodeProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [focused, setFocused] = useState(false);
  const row = useAnimationControls();
  const chars = value.slice(0, length).split("");
  const compact = length > 4;

  useEffect(() => {
    if (status === "error") void row.start({ x: [0, -9, 8, -6, 4, -2, 0], transition: { duration: 0.45 } });
  }, [status, row]);

  return (
    <motion.div
      animate={row}
      dir="ltr"
      data-status={status}
      className={cn("relative inline-flex items-center", compact ? "gap-1.5" : "gap-2.5", disabled && "opacity-60", className)}
    >
      {Array.from({ length }, (_, i) => {
        const char = chars[i];
        const active = focused && !disabled && status === "idle" && (i === chars.length || (i === length - 1 && chars.length === length));
        return (
          <div key={i} className="contents">
            {compact && i === length / 2 && <span aria-hidden className="mx-0.5 h-0.5 w-2 rounded-full bg-muted-foreground/40" />}
            <motion.div
              aria-hidden
              style={{ borderRadius: corner }}
              animate={status === "success" ? { y: [0, -6, 0], scale: [1, 1.06, 1] } : { y: 0, scale: active ? 1.04 : 1 }}
              transition={status === "success" ? { delay: i * 0.05, duration: 0.42, ease: "easeOut" } : { type: "spring", stiffness: 500, damping: 28 }}
              className={cn(
                "flex items-center justify-center border bg-card font-semibold tabular-nums shadow-card transition-[border-color,box-shadow,color,background-color] duration-200",
                compact ? "h-12 w-10 text-xl" : "size-14 text-2xl",
                active && "border-ring ring-[3px] ring-ring/30",
                status === "error" && "border-destructive bg-destructive/5 text-destructive",
                status === "success" && "border-success bg-success/10 text-success",
              )}
            >
              {char ? (
                <motion.span
                  key={`${i}-${char}`}
                  initial={{ scale: 0.3, opacity: 0, y: 6 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 560, damping: 34 - bounce * 0.22 }}
                >
                  {char}
                </motion.span>
              ) : active ? (
                <span className="h-6 w-0.5 rounded-full bg-foreground motion-safe:animate-pulse" />
              ) : null}
            </motion.div>
          </div>
        );
      })}
      <input
        name={name}
        aria-label={label}
        aria-invalid={status === "error" || undefined}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        disabled={disabled}
        autoFocus={autoFocus}
        spellCheck={false}
        value={value}
        onFocus={(e) => {
          setFocused(true);
          // Typing always continues at the end, as the boxes suggest.
          const end = e.currentTarget.value.length;
          e.currentTarget.setSelectionRange(end, end);
        }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const next = toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, length);
          setInner(next);
          onChange?.(next);
          if (next.length === length && value.length !== length) onComplete?.(next);
        }}
        className="absolute inset-0 size-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent [font-size:16px]"
      />
    </motion.div>
  );
}
