// Password reveal: a password field whose eye button opens and closes like
// an eye. Pressing it draws the slash away (or back), and the text resolves
// out of a blur as its letters settle from wide to normal spacing. With
// `autoHide`, a thin ring around the eye counts down and the password masks
// itself again when it runs out. A Caps Lock hint pops in while Caps Lock is
// on. The button is a real toggle (aria-pressed) and the field a real
// password input, so password managers work. Reduced motion skips the blur.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { ArrowBigUp } from "lucide-react";

import { cn } from "@/lib/cn";

export type PasswordRevealProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Mask again this many seconds after revealing; 0 keeps it shown. */
  autoHide?: number;
  /** Blur the text resolves from, in px. */
  blur?: number;
  /** Extra letter spacing the text settles from, in em. */
  spread?: number;
  label?: string;
  autoComplete?: string;
  className?: string;
};

function EyeGlyph({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <motion.path
        d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"
        initial={false}
        animate={{ scaleY: open ? 1 : 0.82 }}
        style={{ originX: "50%", originY: "50%" }}
        transition={{ type: "spring", stiffness: 500, damping: 22 }}
      />
      <motion.circle cx={12} cy={12} r={3} initial={false} animate={{ scale: open ? 1 : 0.6 }} transition={{ type: "spring", stiffness: 500, damping: 18 }} />
      <motion.path d="M4 4l16 16" initial={false} animate={{ pathLength: open ? 0 : 1, opacity: open ? 0 : 1 }} transition={{ duration: 0.22, ease: "easeOut" }} />
    </svg>
  );
}

export function PasswordReveal({
  value: controlled,
  defaultValue = "",
  onChange,
  autoHide = 0,
  blur = 6,
  spread = 0.25,
  label = "Password",
  autoComplete = "current-password",
  className,
}: PasswordRevealProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const reduce = useReducedMotion();
  const text = useAnimationControls();
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (shown && autoHide > 0) timer.current = window.setTimeout(() => setShown(false), autoHide * 1000);
  }, [shown, autoHide]);

  const toggle = () => {
    const next = !shown;
    setShown(next);
    if (next && !reduce) {
      void text.start({
        filter: [`blur(${blur}px)`, "blur(0px)"],
        letterSpacing: [`${spread}em`, "0em"],
        opacity: [0.4, 1],
        transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] },
      });
    }
  };
  const readCaps = (e: ReactKeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));

  return (
    <div className={cn("flex w-full max-w-xs flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <AnimatePresence>
          {caps && (
            <motion.span
              initial={{ opacity: 0, y: 4, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              className="flex items-center gap-1 rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-foreground"
              role="status"
            >
              <ArrowBigUp className="size-3.5" /> Caps Lock is on
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="relative flex h-11 items-center rounded-xl border bg-card shadow-card transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
        <motion.input
          id={id}
          animate={text}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          spellCheck={false}
          autoCapitalize="off"
          value={value}
          onKeyDown={readCaps}
          onKeyUp={readCaps}
          onBlur={() => setCaps(false)}
          onChange={(e) => {
            setInner(e.target.value);
            onChange?.(e.target.value);
          }}
          className="h-full min-w-0 flex-1 bg-transparent ps-3.5 text-[15px] outline-none"
        />
        <motion.button
          type="button"
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          aria-controls={id}
          onClick={toggle}
          whileTap={{ scale: 0.88 }}
          className="relative me-0.5 flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <EyeGlyph open={shown} />
          {autoHide > 0 && shown && (
            <svg viewBox="0 0 40 40" className="pointer-events-none absolute inset-0 size-10 -rotate-90" aria-hidden>
              <motion.circle
                key={String(shown)}
                cx={20}
                cy={20}
                r={15}
                fill="none"
                stroke="var(--primary)"
                strokeWidth={2}
                strokeLinecap="round"
                initial={{ pathLength: 1 }}
                animate={{ pathLength: 0 }}
                transition={{ duration: autoHide, ease: "linear" }}
              />
            </svg>
          )}
        </motion.button>
      </div>
    </div>
  );
}
