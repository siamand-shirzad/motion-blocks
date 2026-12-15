// Share pill: a compact "Share" pill that opens sideways on hover to show the
// ways to share, each icon springing in a beat after the last. "Copy link"
// copies the URL and swaps to a tick for a moment. The pill opens on hover,
// on keyboard focus anywhere inside it and on tap (for touch), and closes
// when the pointer or focus leaves or on Escape. Each target is a labelled
// button with a tooltip-style caption.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Link, Mail, MessageCircle, QrCode, Share2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type ShareTarget = { id: string; label: string; icon: ReactNode; onSelect?: () => void };

export type SharePillProps = {
  /** The link that "Copy link" copies. */
  url?: string;
  targets?: ShareTarget[];
  /** Delay between icons as they appear, in ms. */
  stagger?: number;
  /** How lively the pill opens, 0 (none) to 100. */
  bounce?: number;
  /** Keep the "Share" word visible while open. */
  keepLabel?: boolean;
  className?: string;
};

const DEFAULT_TARGETS: ShareTarget[] = [
  { id: "mail", label: "Email", icon: <Mail className="size-4" /> },
  { id: "message", label: "Message", icon: <MessageCircle className="size-4" /> },
  { id: "qr", label: "QR code", icon: <QrCode className="size-4" /> },
];

export function SharePill({ url = "https://example.com/launch", targets = DEFAULT_TARGETS, stagger = 40, bounce = 35, keepLabel = false, className }: SharePillProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = () => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const spring = { type: "spring" as const, stiffness: 420, damping: 32 - bounce * 0.22 };
  const all: ShareTarget[] = [{ id: "copy", label: copied ? "Copied" : "Copy link", icon: copied ? <Check className="size-4" /> : <Link className="size-4" />, onSelect: copy }, ...targets];
  const item =
    "group/t relative flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <motion.div
      layout
      role="group"
      aria-label="Share"
      transition={spring}
      style={{ borderRadius: 999 }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      className={cn("inline-flex h-12 items-center gap-0.5 border bg-card p-1 shadow-raised", className)}
    >
      <motion.button
        layout="position"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <motion.span animate={{ rotate: open ? -15 : 0 }} transition={spring} className="flex">
          <Share2 className="size-4" aria-hidden />
        </motion.span>
        <AnimatePresence initial={false} mode="popLayout">
          {(!open || keepLabel) && (
            <motion.span key="label" initial={{ opacity: 0, filter: "blur(3px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(3px)" }} transition={{ duration: 0.15 }}>
              Share
            </motion.span>
          )}
        </AnimatePresence>
        {open && !keepLabel && <span className="sr-only">Share</span>}
      </motion.button>
      <AnimatePresence initial={false} mode="popLayout">
        {open && (
          <motion.span key="sep" aria-hidden initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0 }} className="mx-0.5 h-5 w-px shrink-0 bg-border" />
        )}
        {open &&
          all.map((t, i) => (
            <motion.button
              key={t.id}
              type="button"
              aria-label={t.label}
              onClick={t.onSelect}
              initial={{ opacity: 0, scale: 0.3, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.1 } }}
              transition={{ ...spring, delay: (i * stagger) / 1000 }}
              whileTap={{ scale: 0.88 }}
              className={cn(item, t.id === "copy" && copied && "text-success hover:text-success")}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={t.label} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 600, damping: 22 }} className="flex" aria-hidden>
                  {t.icon}
                </motion.span>
              </AnimatePresence>
              {/* Caption above the icon on hover or focus. */}
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-full mb-2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background opacity-0 transition-opacity group-hover/t:opacity-100 group-focus-visible/t:opacity-100"
              >
                {t.label}
              </span>
            </motion.button>
          ))}
      </AnimatePresence>
      <span className="sr-only" aria-live="polite">{copied ? "Link copied" : ""}</span>
    </motion.div>
  );
}
