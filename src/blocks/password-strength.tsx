// Password strength: a password field with a segmented meter and a list of
// rules. As you type, segments fill one after another with a slight stagger
// and take the colour of the current strength, the verdict word rolls to the
// new one, and each rule ticks itself off (the tick draws in, the row
// brightens). The field is a real type="password" input with a show/hide
// button; the meter is a role="meter" with a text value, and the verdict is
// announced politely. Segments fill from the inline start, so RTL mirrors.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/cn";

export type PasswordRule = { label: string; test: (pw: string) => boolean };

export type PasswordStrengthProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Number of meter segments. */
  segments?: number;
  /** Show the rule checklist under the meter. */
  rules?: boolean;
  minLength?: number;
  /** Delay between segments as they fill, in ms. */
  stagger?: number;
  label?: string;
  className?: string;
};

const VERDICTS = ["Too short", "Weak", "Fair", "Good", "Strong"] as const;
const TONE = ["bg-destructive", "bg-destructive", "bg-warning", "bg-chart-2", "bg-success"];
const TEXT_TONE = ["text-destructive", "text-destructive", "text-warning", "text-chart-2", "text-success"];

const makeRules = (min: number): PasswordRule[] => [
  { label: `At least ${min} characters`, test: (p) => p.length >= min },
  { label: "Upper and lower case letters", test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: "A number", test: (p) => /\d/.test(p) },
  { label: "A symbol like ! or #", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

/** 0..4: too short, weak, fair, good, strong. */
export function scorePassword(pw: string, minLength = 8) {
  if (pw.length === 0) return 0;
  if (pw.length < minLength) return 0;
  const passed = makeRules(minLength).filter((r) => r.test(pw)).length;
  const long = pw.length >= minLength + 4 ? 1 : 0;
  return Math.min(4, Math.max(1, passed - 1 + long));
}

export function PasswordStrength({
  value: controlled,
  defaultValue = "",
  onChange,
  segments = 4,
  rules: showRules = true,
  minLength = 8,
  stagger = 60,
  label = "Password",
  className,
}: PasswordStrengthProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [shown, setShown] = useState(false);
  const score = scorePassword(value, minLength);
  const filled = value.length === 0 ? 0 : Math.max(1, Math.round((score / 4) * segments));
  const verdict = value.length === 0 ? "" : VERDICTS[score];
  const rules = makeRules(minLength);

  return (
    <div className={cn("flex w-full max-w-xs flex-col gap-3", className)}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <div className="relative flex h-11 items-center rounded-xl border bg-card shadow-card transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
          <input
            id={id}
            type={shown ? "text" : "password"}
            autoComplete="new-password"
            spellCheck={false}
            value={value}
            aria-describedby={`${id}-verdict`}
            onChange={(e) => {
              setInner(e.target.value);
              onChange?.(e.target.value);
            }}
            className="h-full min-w-0 flex-1 bg-transparent ps-3.5 text-[15px] outline-none"
          />
          <button
            type="button"
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            onClick={() => setShown((s) => !s)}
            className="me-0.5 flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div role="meter" aria-label="Password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={score} aria-valuetext={verdict || "Empty"} className="flex flex-1 gap-1.5">
          {Array.from({ length: segments }, (_, i) => {
            const on = i < filled;
            return (
              <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <motion.div
                  className={cn("h-full origin-left rounded-full transition-colors duration-300 rtl:origin-right", TONE[score])}
                  initial={false}
                  animate={{ scaleX: on ? 1 : 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32, delay: ((on ? i : segments - 1 - i) * stagger) / 1000 }}
                />
              </div>
            );
          })}
        </div>
        <span id={`${id}-verdict`} aria-live="polite" className="relative h-5 w-20 overflow-hidden text-end text-xs font-medium">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={verdict}
              className={cn("absolute inset-x-0", TEXT_TONE[score])}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
            >
              {verdict}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>

      {showRules && (
        <ul className="flex flex-col gap-1.5">
          {rules.map((r) => {
            const ok = r.test(value);
            return (
              <li key={r.label} className={cn("flex items-center gap-2 text-xs transition-colors duration-200", ok ? "text-foreground" : "text-muted-foreground")}>
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ scale: ok ? [1, 1.25, 1] : 1 }}
                  transition={{ duration: 0.3 }}
                  className={cn("flex size-4 shrink-0 items-center justify-center rounded-full transition-colors duration-200", ok ? "bg-success text-primary-foreground" : "bg-muted")}
                >
                  <svg viewBox="0 0 16 16" className="size-2.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <motion.path d="M3.5 8.5 6.6 11.5 12.5 4.8" initial={false} animate={{ pathLength: ok ? 1 : 0 }} transition={{ duration: 0.22, ease: "easeOut" }} />
                  </svg>
                </motion.span>
                <span>{r.label}</span>
                <span className="sr-only">{ok ? "(done)" : "(not yet)"}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
