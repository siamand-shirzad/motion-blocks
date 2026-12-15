// AI credential setup: connect a generic service with a bot token and a signing
// secret. Fields are masked with a reveal toggle, detect a pasted value (a small
// "Pasted" note and a tidy-up of stray whitespace) and validate their format as
// you type (token: "svc-" + 24+ characters; secret: 32 hex characters). Connect
// stays disabled until both are valid, then runs visible steps (checking token,
// checking scopes, saving) and ends in a success state. Demo values only: nothing
// is sent anywhere. Try: svc-demo-0123456789abcdefghijklmn and
// 0123456789abcdef0123456789abcdef.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, CircleCheck, Eye, EyeOff, KeyRound, LoaderCircle, Plug } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

const TOKEN_RE = /^svc-[A-Za-z0-9-]{24,}$/;
const SECRET_RE = /^[0-9a-f]{32}$/i;
const STEPS = ["Checking token", "Checking scopes", "Saving connection"];

function Field({ id, label, hint, value, onChange, valid, sound, placeholder }: { id: string; label: string; hint: string; value: string; onChange: (v: string) => void; valid: boolean; sound: boolean; placeholder: string }) {
  const [show, setShow] = useState(false);
  const [pasted, setPasted] = useState(false);
  const touched = value.length > 0;
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-center justify-between text-xs font-medium">
        {label}
        <AnimatePresence>
          {pasted && <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[11px] font-normal text-muted-foreground">Pasted</motion.span>}
        </AnimatePresence>
      </label>
      <div
        className={cn(
          "flex h-11 items-center gap-1 rounded-xl border bg-background ps-3 pe-1 transition-[box-shadow,border-color] focus-within:ring-[3px] focus-within:ring-ring/50",
          touched && (valid ? "border-success/60" : "border-destructive/50"),
        )}
      >
        <KeyRound aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          id={id}
          dir="ltr"
          type={show ? "text" : "password"}
          autoComplete="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          aria-invalid={touched && !valid}
          aria-describedby={`${id}-hint`}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text").trim();
            e.preventDefault();
            onChange(text);
            setPasted(true);
            window.setTimeout(() => setPasted(false), 1800);
            if (sound) playSound("pop");
          }}
          onChange={(e) => {
            onChange(e.target.value.trim());
            if (sound) playSound("type");
          }}
          className="min-w-0 flex-1 bg-transparent text-sm tracking-wide outline-none placeholder:tracking-normal placeholder:text-muted-foreground"
        />
        <span className="flex size-5 items-center justify-center">
          <AnimatePresence>{touched && valid && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 20 }}><Check className="size-4 text-success" /></motion.span>}</AnimatePresence>
        </span>
        <button
          type="button"
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={show}
          onClick={() => setShow((s) => !s)}
          className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      <p id={`${id}-hint`} className={cn("mt-1 text-[11px]", touched && !valid ? "text-destructive" : "text-muted-foreground")}>{touched && !valid ? hint : "Stored encrypted. Never shown again."}</p>
    </div>
  );
}

export type AiCredentialSetupProps = {
  service?: string;
  /** Milliseconds each verify step takes. */
  stepMs?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiCredentialSetup({ service = "Relay", stepMs = 900, corner = 20, sound = true, className }: AiCredentialSetupProps) {
  const [token, setToken] = useState("");
  const [secret, setSecret] = useState("");
  const [step, setStep] = useState(-1); // -1 idle, 0..n-1 running, n done
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const ok = TOKEN_RE.test(token) && SECRET_RE.test(secret);
  const running = step >= 0 && step < STEPS.length;
  const done = step >= STEPS.length;

  const run = (i: number) => {
    setStep(i);
    if (i >= STEPS.length) {
      if (sound) playSound("success");
      return;
    }
    timer.current = window.setTimeout(() => run(i + 1), stepMs);
  };
  const reset = () => {
    window.clearTimeout(timer.current);
    setStep(-1);
    setToken("");
    setSecret("");
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("w-full max-w-sm border bg-card p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-accent-foreground"><Plug className="size-4" /></span>
        <div className="leading-tight">
          <h3 className="text-sm font-semibold">Connect {service}</h3>
          <p className="text-xs text-muted-foreground">Let your agent post and read messages.</p>
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 26 }} className="flex flex-col items-center gap-2 py-6 text-center" role="status">
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.1 }} className="flex size-12 items-center justify-center rounded-full bg-success/15 text-success"><CircleCheck className="size-6" /></motion.span>
            <div className="text-sm font-semibold">{service} is connected</div>
            <p className="text-xs text-muted-foreground">3 scopes granted: read, write, history.</p>
            <button type="button" onClick={() => { if (sound) playSound("click"); reset(); }} className="mt-1 min-h-10 rounded-xl px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Start over</button>
          </motion.div>
        ) : (
          <motion.form key="form" exit={{ opacity: 0 }} onSubmit={(e) => { e.preventDefault(); if (ok && !running) { if (sound) playSound("press"); run(0); } }} className="space-y-3">
            <Field id="cred-token" label="Bot token" hint="Starts with svc- and has 24+ letters or digits." value={token} onChange={setToken} valid={TOKEN_RE.test(token)} sound={sound} placeholder="svc-…" />
            <Field id="cred-secret" label="Signing secret" hint="Needs 32 hex characters (0-9, a-f)." value={secret} onChange={setSecret} valid={SECRET_RE.test(secret)} sound={sound} placeholder="32 hex characters" />
            <ul className="space-y-1" aria-live="polite">
              {STEPS.map((s, i) => step >= i && (
                <motion.li key={s} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 text-xs text-muted-foreground">
                  {step > i ? <Check className="size-3.5 text-success" /> : <LoaderCircle className="size-3.5 motion-safe:animate-spin" />}
                  <span className={step > i ? "text-foreground" : ""}>{s}{step > i ? "" : "…"}</span>
                </motion.li>
              ))}
            </ul>
            <button
              type="submit"
              disabled={!ok || running}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-card transition-[transform,opacity] active:scale-[0.98] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {running ? <><LoaderCircle className="size-4 motion-safe:animate-spin" /> Verifying…</> : "Connect"}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
