// Form error: a single field with a submit button that explains what is
// wrong the moment it matters. An invalid submit shakes the field, tints it,
// and slides a message open underneath (the space opens smoothly instead of
// jumping); fixing the value swaps the warning icon for a green tick and
// folds the message away. After the first error the field re-checks as you
// type, so the message leaves as soon as it is fixed. The input carries
// aria-invalid and aria-describedby pointing at the message, which is a live
// region; focus returns to the field after a failed submit.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { ArrowRight, CircleCheck, CircleExclamationPoint, LoaderCircle } from "lucide-react";

import { cn } from "@/lib/cn";

export type FormErrorFieldProps = {
  label?: string;
  placeholder?: string;
  type?: "email" | "text" | "url" | "tel";
  defaultValue?: string;
  /** Return a message when the value is wrong, or null when it is fine. */
  validate?: (value: string) => string | null;
  /** When the first check happens; after an error it always re-checks as you type. */
  validateOn?: "submit" | "blur" | "change";
  /** Called with a valid value; a promise shows a spinner until it settles. */
  onSubmit?: (value: string) => void | Promise<void>;
  submitLabel?: string;
  /** Shake distance in px; 0 for none. */
  shake?: number;
  /** How lively the message and icons arrive, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const defaultValidate = (v: string) => {
  if (!v.trim()) return "Enter your email address.";
  if (!v.includes("@")) return "An email address needs an @, like name@example.com.";
  if (!EMAIL.test(v.trim())) return "That doesn't look like a full email address.";
  return null;
};

export function FormErrorField({
  label = "Email",
  placeholder = "you@example.com",
  type = "email",
  defaultValue = "",
  validate = defaultValidate,
  validateOn = "blur",
  onSubmit,
  submitLabel = "Subscribe",
  shake = 8,
  bounce = 40,
  className,
}: FormErrorFieldProps) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const field = useAnimationControls();
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const spring = { type: "spring" as const, stiffness: 460, damping: 32 - bounce * 0.2 };
  const check = (v: string) => {
    const msg = validate(v);
    setError(msg);
    setChecked(true);
    return msg;
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const msg = check(value);
    if (msg) {
      if (shake > 0) void field.start({ x: [0, -shake, shake * 0.8, -shake * 0.5, shake * 0.3, 0], transition: { duration: 0.42 } });
      input.current?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit?.(value.trim());
      if (mounted.current) setSent(true);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const valid = checked && !error && value !== "";
  const msgId = `${id}-msg`;

  return (
    <form noValidate onSubmit={submit} className={cn("flex w-full max-w-xs flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex gap-2">
        <motion.div
          animate={field}
          className={cn(
            "relative flex h-11 min-w-0 flex-1 items-center rounded-xl border bg-card shadow-card transition-[border-color,box-shadow,background-color] duration-200 focus-within:ring-[3px]",
            error ? "border-destructive bg-destructive/5 focus-within:ring-destructive/20" : "focus-within:border-ring focus-within:ring-ring/25",
          )}
        >
          <input
            ref={input}
            id={id}
            type={type}
            value={value}
            placeholder={placeholder}
            autoComplete={type === "email" ? "email" : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={msgId}
            onChange={(e) => {
              setValue(e.target.value);
              setSent(false);
              if (error || validateOn === "change") check(e.target.value);
            }}
            onBlur={() => {
              if (validateOn === "blur" && value !== "") check(value);
            }}
            className="h-full min-w-0 flex-1 bg-transparent ps-3.5 text-[15px] outline-none placeholder:text-muted-foreground"
          />
          <span className="flex size-10 shrink-0 items-center justify-center">
            <AnimatePresence mode="popLayout" initial={false}>
              {error ? (
                <motion.span key="bad" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={spring} className="text-destructive">
                  <CircleExclamationPoint className="size-4" aria-hidden />
                </motion.span>
              ) : valid ? (
                <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring} className="text-success">
                  <CircleCheck className="size-4" aria-hidden />
                </motion.span>
              ) : null}
            </AnimatePresence>
          </span>
        </motion.div>
        <motion.button
          type="submit"
          whileTap={{ scale: 0.95 }}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {busy ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-label="Sending" /> : sent ? "Done" : submitLabel}
          {!busy && !sent && <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />}
        </motion.button>
      </div>
      <div id={msgId} aria-live="polite">
        <AnimatePresence initial={false}>
          {(error || sent) && (
            <motion.div
              key={error ? "error" : "sent"}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={spring}
              className="overflow-hidden"
            >
              <motion.p
                initial={{ y: -6 }}
                animate={{ y: 0 }}
                transition={spring}
                className={cn("pt-0.5 text-xs", error ? "text-destructive" : "text-success")}
              >
                {error ?? "Thanks! Check your inbox to confirm."}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}
