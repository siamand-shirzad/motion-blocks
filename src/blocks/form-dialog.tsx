// Form dialog: the add/edit form of an app (a new customer, a new product)
// in a modal dialog. The trigger opens a panel that rises in on a spring with
// its fields in a two-column grid. Submitting validates through your
// onSubmit: return field errors and the panel gives a small shake, each error
// slides in under its field and focus jumps to the first one; resolve and the
// button turns into a spinner, then a check ("Saved"), then the dialog
// closes. Closing with unsaved edits asks first in a bar that slides into the
// footer ("Discard changes?").
// Accessibility: role="dialog" with aria-modal, labelled by its title and
// described by its description; focus moves to the first field, Tab is
// trapped, Escape closes (through the unsaved-changes check), focus returns
// to the trigger, and page scroll is locked (unless `contained`). Fields are
// real <label>ed inputs with aria-invalid and aria-describedby.

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { Check, LoaderCircle, Plus, X } from "lucide-react";

import { cn } from "@/lib/cn";

type Errors = Record<string, string>;
const FormCtx = createContext<{ errors: Errors; clear: (name: string) => void }>({ errors: {}, clear: () => {} });

export type FieldProps = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "number";
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  /** Choices render a select. */
  options?: string[];
  multiline?: boolean;
  /** Span both columns. */
  wide?: boolean;
  hint?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
  dir?: "ltr" | "rtl" | "auto";
};

/** A labelled field that shows its error from the surrounding FormDialog. */
export function Field({ name, label, type = "text", placeholder, defaultValue, required, options, multiline, wide, hint, inputMode, dir }: FieldProps) {
  const { errors, clear } = useContext(FormCtx);
  const id = useId();
  const error = errors[name];
  const control = cn(
    "w-full rounded-lg border bg-card px-3 text-sm shadow-card outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30",
    error && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25",
  );
  const shared = { id, name, required, "aria-invalid": !!error || undefined, "aria-describedby": `${id}-msg`, onInput: () => error && clear(name) };
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", wide && "sm:col-span-2")}>
      <label htmlFor={id} className="text-xs font-medium">
        {label}
        {required && <span className="text-destructive" aria-hidden> *</span>}
      </label>
      {options ? (
        <select {...shared} defaultValue={defaultValue} className={cn(control, "h-10")}>
          {options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : multiline ? (
        <textarea {...shared} defaultValue={defaultValue} placeholder={placeholder} rows={2} className={cn(control, "min-h-16 resize-none py-2")} />
      ) : (
        <input {...shared} type={type} dir={dir} inputMode={inputMode} defaultValue={defaultValue} placeholder={placeholder} autoComplete="off" className={cn(control, "h-10")} />
      )}
      <div id={`${id}-msg`} className="relative min-h-4 text-xs" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {error ? (
            <motion.p key="e" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="text-destructive">{error}</motion.p>
          ) : hint ? (
            <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-muted-foreground">{hint}</motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export type FormDialogProps = {
  title?: string;
  description?: string;
  /** Text of the default trigger button. */
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Return field errors to keep the dialog open, or nothing to succeed. */
  onSubmit?: (data: FormData) => Promise<Errors | void> | Errors | void;
  submitLabel?: string;
  children?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Ask before closing with edits. */
  confirmDiscard?: boolean;
  /** Fill the nearest positioned ancestor instead of the viewport (for previews). */
  contained?: boolean;
  /** Spring overshoot of the panel, 0–100. */
  bounce?: number;
  className?: string;
};

/** The default body: a new-customer form. */
function CustomerFields() {
  return (
    <>
      <Field name="name" label="Company name" placeholder="Northwind Builders" required wide />
      <Field name="kind" label="Party type" options={["Customer", "Supplier", "Both"]} />
      <Field name="code" label="Account code" placeholder="C-1009" dir="ltr" hint="Matches your accounting system" />
      <Field name="phone" label="Phone" type="tel" inputMode="tel" placeholder="(415) 555-0132" dir="ltr" required />
      <Field name="email" label="Email" type="email" placeholder="orders@northwind.com" dir="ltr" />
      <Field name="notes" label="Delivery notes" placeholder="Gate code, unloading hours…" multiline wide />
    </>
  );
}

const defaultSubmit = async (data: FormData): Promise<Errors | void> => {
  const errors: Errors = {};
  if (!String(data.get("name") ?? "").trim()) errors.name = "Enter the company name";
  const phone = String(data.get("phone") ?? "").replace(/\D/g, "");
  if (phone.length < 7) errors.phone = "Enter a phone number with at least 7 digits";
  const email = String(data.get("email") ?? "");
  if (email && !/^\S+@\S+\.\S+$/.test(email)) errors.email = "That email doesn't look right";
  await new Promise((r) => setTimeout(r, 900));
  return Object.keys(errors).length ? errors : undefined;
};

export function FormDialog({
  title = "New customer",
  description = "Add a party you sell to or buy from. You can edit it later.",
  triggerLabel = "New customer",
  open: controlled,
  onOpenChange,
  onSubmit = defaultSubmit,
  submitLabel = "Save customer",
  children,
  size = "md",
  confirmDiscard = true,
  contained = false,
  bounce = 25,
  className,
}: FormDialogProps) {
  const [inner, setInner] = useState(false);
  const open = controlled ?? inner;
  const setOpen = (v: boolean) => {
    setInner(v);
    onOpenChange?.(v);
  };
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const [panel, animate] = useAnimate<HTMLDivElement>();
  const form = useRef<HTMLFormElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setStatus("idle");
    setDirty(false);
    setAsking(false);
    restore.current = (document.activeElement as HTMLElement) ?? trigger.current;
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("input,select,textarea")?.focus());
    const prev = document.body.style.overflow;
    if (!contained) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(timer.current);
      (restore.current ?? trigger.current)?.focus?.();
    };
  }, [open, contained]);

  const requestClose = () => {
    if (status === "saving") return;
    if (confirmDiscard && dirty && status !== "saved") return setAsking(true);
    setOpen(false);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status !== "idle") return;
    setAsking(false);
    setStatus("saving");
    const result = await onSubmit(new FormData(e.currentTarget));
    if (result && Object.keys(result).length) {
      setStatus("idle");
      setErrors(result);
      animate(panel.current, { x: [0, -8, 7, -4, 3, 0] }, { duration: 0.36 });
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    setStatus("saved");
    timer.current = window.setTimeout(() => setOpen(false), 750);
  };

  const trap = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (asking) setAsking(false);
      else requestClose();
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const f = Array.from((panel.current as HTMLElement).querySelectorAll<HTMLElement>("input,select,textarea,button:not([disabled])")).filter((el) => el.offsetParent !== null);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const spring = { type: "spring" as const, stiffness: 420, damping: 34 - bounce * 0.2 };
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn("inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card outline-none transition-transform active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
      >
        <Plus className="size-4" /> {triggerLabel}
      </button>

      <AnimatePresence>
        {open && (
          <div className={cn("z-50 flex items-center justify-center p-3", contained ? "absolute inset-0" : "fixed inset-0")}>
            <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={requestClose} className="absolute inset-0 bg-[color-mix(in_oklab,var(--foreground)_30%,transparent)] backdrop-blur-[2px]" />
            <motion.div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-t`}
              aria-describedby={`${id}-d`}
              onKeyDown={trap}
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.15 } }}
              transition={spring}
              className={cn("relative flex max-h-full w-full flex-col overflow-hidden rounded-2xl border bg-card shadow-raised", size === "sm" ? "max-w-sm" : size === "lg" ? "max-w-2xl" : "max-w-lg")}
            >
              <header className="flex items-start gap-3 px-5 pb-3 pt-4">
                <div className="min-w-0 flex-1">
                  <h2 id={`${id}-t`} className="text-base font-semibold">{title}</h2>
                  <p id={`${id}-d`} className="mt-0.5 text-sm text-muted-foreground">{description}</p>
                </div>
                <button type="button" aria-label="Close" onClick={requestClose} className="-me-2 -mt-1 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <X className="size-4" />
                </button>
              </header>

              <form ref={form} noValidate onSubmit={submit} onInput={() => setDirty(true)} className="flex min-h-0 flex-1 flex-col">
                <FormCtx.Provider value={{ errors, clear: (n) => setErrors(({ [n]: _gone, ...rest }) => (void _gone, rest)) }}>
                  <fieldset disabled={status !== "idle"} className="grid min-h-0 flex-1 grid-cols-1 gap-x-3 gap-y-0.5 overflow-y-auto px-5 pb-2 sm:grid-cols-2">
                    {children ?? <CustomerFields />}
                  </fieldset>
                </FormCtx.Provider>

                <footer className="relative flex items-center justify-end gap-2 overflow-hidden border-t bg-muted/40 px-5 py-3">
                  <AnimatePresence>
                    {asking && (
                      <motion.div
                        role="alertdialog"
                        aria-label="Discard changes?"
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "100%" }}
                        transition={{ type: "spring", stiffness: 520, damping: 40 }}
                        className="absolute inset-0 z-10 flex items-center gap-2 bg-card px-5"
                      >
                        <p className="min-w-0 flex-1 truncate text-sm font-medium">Discard your changes?</p>
                        <button type="button" autoFocus onClick={() => setAsking(false)} className="h-9 rounded-lg border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Keep editing</button>
                        <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg bg-destructive px-3 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Discard</button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <button type="button" onClick={requestClose} disabled={status === "saving"} className="h-10 rounded-lg px-3.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    Cancel
                  </button>
                  <motion.button
                    type="submit"
                    layout
                    transition={spring}
                    aria-busy={status === "saving"}
                    className={cn("relative inline-flex h-10 min-w-32 items-center justify-center gap-2 overflow-hidden rounded-lg px-4 text-sm font-medium shadow-card outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", status === "saved" ? "bg-success text-primary-foreground" : "bg-primary text-primary-foreground")}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={status} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.18 }} className="inline-flex items-center gap-2">
                        {status === "saving" ? <><LoaderCircle className="size-4 motion-safe:animate-spin" /> Saving…</> : status === "saved" ? <><Check className="size-4" strokeWidth={3} /> Saved</> : submitLabel}
                      </motion.span>
                    </AnimatePresence>
                  </motion.button>
                </footer>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
