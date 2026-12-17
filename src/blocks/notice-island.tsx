// Notice island: alerts arrive in a pill at the top of the screen, the way a
// notification settles into the island. Compact, it shows the newest title
// and a count when more are waiting. Press it and the pill swells into a
// card with the message and two actions; Dismiss reveals the next one, Open
// keeps it and collapses. Escape collapses. The island is one button while
// it is compact; the card's actions are their own buttons. A polite live
// region names each arrival.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bell, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type IslandNotice = { id: string; app: string; title: string; body: string };

export type NoticeIslandProps = {
  notices?: IslandNotice[];
  /** How lively the pill swells, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius of the open card, in px. */
  corner?: number;
  onDismiss?: (id: string) => void;
  onOpen?: (notice: IslandNotice) => void;
  className?: string;
};

export function NoticeIsland({ notices = [], bounce = 32, corner = 28, onDismiss, onOpen, className }: NoticeIslandProps) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [spoken, setSpoken] = useState("");
  const seen = useRef<string | null>(null);
  const newest = notices[0];
  const rest = Math.max(0, notices.length - 1);
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: Math.max(16, 34 - bounce * 0.16) };
  const size = !newest
    ? { width: 132, height: 36, borderRadius: 18 }
    : open
      ? { width: 320, height: 156, borderRadius: corner }
      : { width: rest ? 248 : 220, height: 36, borderRadius: 18 };

  useEffect(() => {
    if (!newest) {
      setOpen(false);
      return;
    }
    if (seen.current === newest.id) return;
    seen.current = newest.id;
    setSpoken(`${newest.app}. ${newest.title}`);
  }, [newest]);

  const fade = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: reduced ? 0 : 0.16 },
  };

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <motion.div
        initial={false}
        animate={size}
        transition={spring}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="relative overflow-hidden bg-foreground text-background shadow-raised"
      >
        {!open && (
          <button
            type="button"
            disabled={!newest}
            aria-expanded={false}
            aria-label={newest ? `${newest.title}${rest ? `, ${rest} more` : ""}. Expand` : "No notifications"}
            onClick={() => newest && setOpen(true)}
            className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/70"
          />
        )}
        <AnimatePresence initial={false}>
          {!newest ? (
            <motion.span key="empty" {...fade} className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 text-xs text-background/60">
              <Bell className="size-3.5" />
              Quiet
            </motion.span>
          ) : !open ? (
            <motion.span key={newest.id} {...fade} className="pointer-events-none absolute inset-0 flex items-center gap-2 px-3">
              <Bell className="size-3.5 shrink-0 text-warning" />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">{newest.title}</span>
              {rest > 0 && <span className="rounded-full bg-background/15 px-1.5 text-[10px] font-semibold tabular-nums">+{rest}</span>}
            </motion.span>
          ) : (
            <motion.div key={`open-${newest.id}`} {...fade} className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-4">
              <span className="flex items-start gap-2.5 pe-10">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning/20 text-warning">
                  <Bell className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-background/55">{newest.app}{rest > 0 ? ` · ${rest} more waiting` : ""}</span>
                  <span className="block truncate text-sm font-semibold">{newest.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-background/75">{newest.body}</span>
                </span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        {open && newest && (
          <>
            <button type="button" aria-label="Collapse" onClick={() => setOpen(false)} className="absolute end-4 top-4 z-10 flex size-8 items-center justify-center rounded-full bg-background/10 hover:bg-background/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/70">
              <X className="size-3.5" />
            </button>
            <span className="absolute inset-x-4 bottom-4 z-10 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onDismiss?.(newest.id);
                  setOpen(false);
                }}
                className="h-8 flex-1 rounded-full bg-background/12 text-xs font-semibold hover:bg-background/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/70"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpen?.(newest);
                  setOpen(false);
                }}
                className="h-8 flex-1 rounded-full bg-background text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/70"
              >
                Open
              </button>
            </span>
          </>
        )}
      </motion.div>
      <p role="status" className="sr-only">{spoken}</p>
    </div>
  );
}
