// Announcement dialog: the "what's new" dialog an app shows when a new version
// is ready. A version badge and date sit over a short headline; highlights are
// a list of icon rows that stagger in; "Reload now" runs the update (button
// swaps to a spinner, then a tick, then calls onReload) and "Later" dismisses.
// An optional "force" mode removes Later and Escape for must-have updates.
//
// A real modal: focus moves into the dialog and is trapped, Escape closes (unless
// forced), the page behind stops scrolling, focus returns to whatever opened it,
// and the backdrop click dismisses. Controlled with `open` / `onOpenChange`.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, LoaderCircle, Rocket, Sparkles, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type Highlight = { icon?: LucideIcon; title: string; text: string };

export type AnnouncementDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  version?: string;
  date?: string;
  title?: string;
  summary?: string;
  highlights?: Highlight[];
  /** Called when "Reload now" finishes its animation. Defaults to a page reload. */
  onReload?: () => void;
  /** The update is mandatory: no "Later", no Escape, no backdrop dismiss. */
  force?: boolean;
  reloadLabel?: string;
  /** Delay between highlight rows, in ms. */
  stagger?: number;
  className?: string;
};

export function AnnouncementDialog({
  open,
  onOpenChange,
  version = "1.0.0",
  date,
  title = "What's new",
  summary,
  highlights = [],
  onReload,
  force = false,
  reloadLabel = "Reload now",
  stagger = 70,
  className,
}: AnnouncementDialogProps) {
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const timers = useRef<number[]>([]);

  const dismiss = () => {
    if (!force && phase === "idle") onOpenChange(false);
  };

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setPhase("idle");
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus());
    return () => {
      document.body.style.overflow = prevOverflow;
      opener.current?.focus?.();
    };
  }, [open]);

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const reload = () => {
    if (phase !== "idle") return;
    setPhase("working");
    timers.current.push(
      window.setTimeout(() => setPhase("done"), 1100),
      window.setTimeout(() => {
        if (onReload) onReload();
        else window.location.reload();
      }, 1600),
    );
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      dismiss();
    } else if (e.key === "Tab" && panel.current) {
      const f = Array.from(panel.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) (e.preventDefault(), f[f.length - 1].focus());
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) (e.preventDefault(), f[0].focus());
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-4 backdrop-blur-[2px] sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.target === e.currentTarget && dismiss()}
          onKeyDown={onKeyDown}
        >
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="announce-title"
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={cn("w-full max-w-md overflow-hidden rounded-3xl border bg-popover text-popover-foreground shadow-raised", className)}
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-primary/15 via-accent/60 to-transparent px-6 pb-4 pt-6">
              <motion.span
                aria-hidden
                className="absolute -end-6 -top-6 text-primary/15"
                animate={{ rotate: [0, 8, -4, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              >
                <Sparkles className="size-32" strokeWidth={1} />
              </motion.span>
              <div className="relative flex items-center gap-2">
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary-foreground">v{version}</span>
                {date && <span className="text-xs text-muted-foreground">{date}</span>}
              </div>
              <h2 id="announce-title" className="relative mt-3 text-xl font-semibold tracking-tight">{title}</h2>
              {summary && <p className="relative mt-1 max-w-[30ch] text-sm text-muted-foreground">{summary}</p>}
            </div>

            <ul className="max-h-72 space-y-1 overflow-y-auto px-4 py-3">
              {highlights.map((h, i) => {
                const Icon = h.icon ?? Rocket;
                return (
                  <motion.li
                    key={h.title}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + (i * stagger) / 1000, type: "spring", stiffness: 380, damping: 30 }}
                    className="flex gap-3 rounded-xl p-2"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-tight">{h.title}</p>
                      <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{h.text}</p>
                    </div>
                  </motion.li>
                );
              })}
            </ul>

            <div className="flex items-center justify-end gap-2 border-t bg-muted/40 px-4 py-3">
              {!force && (
                <button
                  type="button"
                  onClick={dismiss}
                  disabled={phase !== "idle"}
                  className="h-11 rounded-xl px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
                >
                  Later
                </button>
              )}
              <button
                type="button"
                data-autofocus
                onClick={reload}
                aria-live="polite"
                className="relative inline-flex h-11 min-w-36 items-center justify-center gap-2 overflow-hidden rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-card transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={phase}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.15 }}
                    className="inline-flex items-center gap-2"
                  >
                    {phase === "idle" && reloadLabel}
                    {phase === "working" && (<><LoaderCircle className="size-4 motion-safe:animate-spin" /> Updating</>)}
                    {phase === "done" && (<><Check className="size-4" strokeWidth={3} /> Ready</>)}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
