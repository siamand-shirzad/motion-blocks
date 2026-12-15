// Copy field: a read-only value (an invite link, an API key) with a copy
// button. Pressing it swaps the copy icon for a tick that springs in, tints
// the button, sweeps a highlight across the text and floats a small "Copied"
// label up; after `resetAfter` it all settles back. Secret values can be
// masked until hovered or focused. If the clipboard is refused, the text is
// selected and the label says to press Ctrl/Cmd+C instead. The button is a
// real <button> whose result is announced through a live region. Values stay
// left-to-right in RTL pages.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/cn";

export type CopyFieldProps = {
  value?: string;
  label?: string;
  /** Show dots instead of the value until hovered or focused. */
  mask?: boolean;
  /** How long the copied state lasts, in ms. */
  resetAfter?: number;
  /** How lively the tick lands, 0 (none) to 100. */
  bounce?: number;
  onCopy?: (value: string) => void;
  className?: string;
};

type State = "idle" | "copied" | "manual";

export function CopyField({ value = "https://acme.studio/invite/7f3K-q9Lx", label = "Invite link", mask = false, resetAfter = 1800, bounce = 50, onCopy, className }: CopyFieldProps) {
  const [state, setState] = useState<State>("idle");
  const [peek, setPeek] = useState(false);
  const [sweep, setSweep] = useState(0);
  const text = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const settle = (next: State) => {
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), next === "manual" ? resetAfter + 1500 : resetAfter);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setSweep((n) => n + 1);
      settle("copied");
      onCopy?.(value);
    } catch {
      // Clipboard refused (permissions, insecure origin): select the text for a manual copy.
      setPeek(true);
      requestAnimationFrame(() => {
        const el = text.current;
        const sel = window.getSelection();
        if (!el || !sel) return;
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
      });
      settle("manual");
    }
  };

  const hidden = mask && !peek;
  const spring = { type: "spring" as const, stiffness: 560, damping: 30 - bounce * 0.2 };
  const copied = state === "copied";

  return (
    <div className={cn("flex w-full max-w-sm flex-col gap-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      <div
        className="relative flex h-11 items-center rounded-xl border bg-muted/50 shadow-card"
        onPointerEnter={() => mask && setPeek(true)}
        onPointerLeave={() => mask && state !== "manual" && setPeek(false)}
      >
        <div className="relative min-w-0 flex-1 overflow-hidden ps-3.5" dir="ltr">
          <span
            ref={text}
            tabIndex={mask ? 0 : -1}
            aria-label={hidden ? `${label}, hidden. Focus to reveal.` : undefined}
            onFocus={() => mask && setPeek(true)}
            onBlur={() => mask && state !== "manual" && setPeek(false)}
            className="block truncate rounded font-mono text-[13px] outline-none select-all focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {hidden ? value.slice(0, 7) + "•".repeat(Math.max(6, Math.min(24, value.length - 7))) : value}
          </span>
          <AnimatePresence>
            {sweep > 0 && copied && (
              <motion.span
                key={sweep}
                aria-hidden
                className="pointer-events-none absolute inset-y-1 w-16 rounded bg-primary/20 blur-sm"
                initial={{ left: "-20%", opacity: 0 }}
                animate={{ left: "110%", opacity: [0, 1, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              />
            )}
          </AnimatePresence>
        </div>
        <div className="relative me-0.5">
          <AnimatePresence>
            {state !== "idle" && (
              <motion.span
                initial={{ opacity: 0, y: 4, scale: 0.9 }}
                animate={{ opacity: 1, y: -6, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.95 }}
                transition={spring}
                className="pointer-events-none absolute end-0 bottom-full mb-1 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium whitespace-nowrap text-background shadow-raised"
              >
                {copied ? "Copied" : "Press Ctrl+C or ⌘C"}
              </motion.span>
            )}
          </AnimatePresence>
          <motion.button
            type="button"
            aria-label={`Copy ${label.toLowerCase()}`}
            onClick={() => void copy()}
            whileTap={{ scale: 0.88 }}
            className={cn(
              "flex size-10 items-center justify-center rounded-lg transition-colors duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              copied ? "bg-success/15 text-success" : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {copied ? (
                <motion.span key="check" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, opacity: 0 }} transition={spring}>
                  <Check className="size-4" strokeWidth={2.8} />
                </motion.span>
              ) : (
                <motion.span key="copy" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} transition={spring}>
                  <Copy className="size-4" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? `${label} copied to clipboard` : state === "manual" ? "Copy blocked. The text is selected; press Control C or Command C." : ""}
      </span>
    </div>
  );
}
