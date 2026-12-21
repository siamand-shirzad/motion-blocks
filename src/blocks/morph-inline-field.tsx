// Morph inline field: a calm read-only row that reshapes into an editable
// field with Save and Cancel on the same surface. Validation keeps the form
// open and explains what is wrong; Enter saves and Escape cancels.
// Accessibility: the display state is a button, the editor is a labelled input
// with aria-invalid and aria-describedby, and focus returns to the row on close.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { Check, Pencil, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type MorphInlineFieldProps = {
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  type?: "text" | "email";
  /** Return an error message, or null when the value is valid. */
  validate?: (value: string) => string | null;
  onSave?: (value: string) => void;
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function MorphInlineField({
  label = "Work email",
  defaultValue = "maya@studio.design",
  placeholder = "you@company.com",
  type = "email",
  validate,
  onSave,
  bounce = 24,
  corner = 16,
  sound = true,
  className,
}: MorphInlineFieldProps) {
  const reduced = useReducedMotion();
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [draft, setDraft] = useState(defaultValue);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const spring: Transition = reduced
    ? { duration: 0.08 }
    : { type: "spring", stiffness: 440 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  useEffect(() => {
    if (editing) {
      const id = window.setTimeout(() => inputRef.current?.select(), reduced ? 0 : 80);
      return () => window.clearTimeout(id);
    }
  }, [editing, reduced]);

  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => setSaved(false), 1600);
    return () => window.clearTimeout(id);
  }, [saved]);

  const open = () => {
    setDraft(value);
    setError(null);
    setEditing(true);
    if (sound) playSound("open");
  };

  const close = (restoreFocus = true) => {
    setEditing(false);
    setError(null);
    if (sound) playSound("close");
    if (restoreFocus) window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  const check = (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) return "This field cannot be empty.";
    if (type === "email" && !emailPattern.test(trimmed)) return "Enter an email like name@company.com.";
    return validate?.(trimmed) ?? null;
  };

  const save = () => {
    const nextError = check(draft);
    if (nextError) {
      setError(nextError);
      if (sound) playSound("error");
      inputRef.current?.focus();
      return;
    }
    const next = draft.trim();
    setValue(next);
    setEditing(false);
    setSaved(true);
    setError(null);
    onSave?.(next);
    if (sound) playSound("success");
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  return (
    <div className={cn("flex min-h-[11rem] w-full max-w-sm flex-col items-center justify-center gap-3", className)}>
      <motion.div
        layout
        transition={spring}
        style={{ borderRadius: corner }}
        className={cn(
          "w-full overflow-hidden border bg-card text-card-foreground shadow-card",
          error && "border-destructive/50",
          saved && "border-success/50",
        )}
      >
        {!editing ? (
          <motion.button
            ref={triggerRef}
            layout
            type="button"
            onClick={open}
            aria-expanded={false}
            className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-start transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="min-w-0">
              <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
              <span className="mt-0.5 block truncate text-sm font-medium">{value}</span>
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground">
              <AnimatePresence mode="wait" initial={false}>
                {saved ? (
                  <motion.span
                    key="saved"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ duration: reduced ? 0 : 0.16 }}
                    className="flex text-success"
                  >
                    <Check className="size-4" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="edit"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    transition={{ duration: reduced ? 0 : 0.16 }}
                    className="flex"
                  >
                    <Pencil className="size-3.5" />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </motion.button>
        ) : (
          <motion.div layout className="flex flex-col">
            <label htmlFor={inputId} className="px-3.5 pt-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {label}
            </label>
            <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-1">
              <input
                id={inputId}
                ref={inputRef}
                type={type}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    save();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    close(true);
                  }
                }}
                placeholder={placeholder}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                className="h-9 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
              <button
                type="button"
                onClick={save}
                aria-label="Save"
                className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <Check className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                aria-label="Cancel"
                className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-4" />
              </button>
            </div>
            <AnimatePresence initial={false}>
              {error ? (
                <motion.p
                  id={errorId}
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: reduced ? 0 : 0.14 }}
                  className="overflow-hidden px-3.5 pb-2.5 text-xs text-destructive"
                >
                  {error}
                </motion.p>
              ) : null}
            </AnimatePresence>
          </motion.div>
        )}
      </motion.div>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {editing ? "Enter to save, Escape to cancel" : saved ? "Saved" : "Tap the row to edit"}
      </p>
    </div>
  );
}
