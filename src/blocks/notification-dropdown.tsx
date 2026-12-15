// Notification dropdown: the header bell. A red count badge pops and the bell
// swings whenever the unread count rises. The panel groups notifications under
// Today / Yesterday / Earlier, with an unread dot and a tinted row for each
// unread item; pressing a row marks it read, "Mark all read" clears the lot,
// the cross dismisses one with a collapse, and an All / Unread tab narrows the
// list. A footer link area and an empty state finish it off.
//
// Accessibility: the bell is a button with aria-expanded and a count in its
// label; Escape closes and refocuses it; outside click closes; the unread count
// change is announced through a polite live region.

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellOff, CheckCheck, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type NotificationItem = {
  id: string;
  title: string;
  body?: string;
  icon?: LucideIcon;
  /** Minutes ago. */
  ago: number;
  read?: boolean;
};

export type NotificationDropdownProps = {
  items?: NotificationItem[];
  onItemsChange?: (items: NotificationItem[]) => void;
  /** Bell pixel size. */
  size?: number;
  /** Which edge of the bell the panel aligns to. */
  align?: "start" | "end";
  className?: string;
};

const ago = (m: number) => (m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);
const groupOf = (m: number) => (m < 720 ? "Today" : m < 2160 ? "Yesterday" : "Earlier");
const GROUPS = ["Today", "Yesterday", "Earlier"];

export function NotificationDropdown({ items: controlled, onItemsChange, size = 44, align = "end", className }: NotificationDropdownProps) {
  const [inner, setInner] = useState<NotificationItem[]>([]);
  const items = controlled ?? inner;
  const set = (next: NotificationItem[]) => {
    setInner(next);
    onItemsChange?.(next);
  };

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);

  const unread = items.filter((n) => !n.read).length;
  const prev = useRef(unread);
  const [swing, setSwing] = useState(0);
  useEffect(() => {
    if (unread > prev.current) setSwing((s) => s + 1);
    prev.current = unread;
  }, [unread]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const grouped = useMemo(() => {
    const list = items.filter((n) => tab === "all" || !n.read).sort((a, b) => a.ago - b.ago);
    return GROUPS.map((g) => ({ g, rows: list.filter((n) => groupOf(n.ago) === g) })).filter((x) => x.rows.length);
  }, [items, tab]);

  return (
    <div
      ref={root}
      className={cn("relative inline-block", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          bell.current?.focus();
        }
      }}
    >
      <button
        ref={bell}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => setOpen((o) => !o)}
        style={{ width: size, height: size }}
        className={cn("relative flex items-center justify-center rounded-full border bg-card shadow-card transition-[background-color,transform] hover:bg-muted active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", open && "bg-muted")}
      >
        <motion.span key={swing} animate={swing ? { rotate: [0, 18, -14, 9, -5, 0] } : undefined} transition={{ duration: 0.6 }} style={{ transformOrigin: "50% 15%" }}>
          <Bell className="size-5" />
        </motion.span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 600, damping: 22 }}
              className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-semibold tabular-nums text-primary-foreground ring-2 ring-background"
            >
              {unread > 9 ? "9+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <p className="sr-only" role="status" aria-live="polite">{unread} unread notifications</p>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
            style={{ transformOrigin: align === "end" ? "top right" : "top left" }}
            className={cn("absolute top-full z-40 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-raised", align === "end" ? "end-0" : "start-0")}
          >
            <header className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <div role="tablist" aria-label="Filter" className="relative flex rounded-full bg-muted p-0.5">
                {(["all", "unread"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={cn("relative h-8 rounded-full px-3 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", tab === t ? "text-foreground" : "text-muted-foreground")}
                  >
                    {tab === t && <motion.span layoutId="notif-tab" className="absolute inset-0 rounded-full bg-card shadow-card" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                    <span className="relative">{t}{t === "unread" && unread > 0 ? ` ${unread}` : ""}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={unread === 0}
                onClick={() => set(items.map((n) => ({ ...n, read: true })))}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:text-muted-foreground disabled:hover:bg-transparent"
              >
                <CheckCheck className="size-4" /> Mark all read
              </button>
            </header>

            <div className="max-h-80 overflow-y-auto">
              {grouped.map(({ g, rows }) => (
                <section key={g} aria-label={g}>
                  <h3 className="sticky top-0 z-10 bg-popover/95 px-3 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground backdrop-blur">{g}</h3>
                  <ul>
                    <AnimatePresence initial={false}>
                      {rows.map((n) => {
                        const Icon = n.icon ?? Bell;
                        return (
                          <motion.li key={n.id} layout="position" exit={{ opacity: 0, height: 0 }} transition={{ type: "spring", stiffness: 500, damping: 40 }} className="group relative overflow-hidden">
                            <button
                              type="button"
                              onClick={() => set(items.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}
                              className={cn("flex w-full gap-3 px-3 py-2.5 pe-10 text-start transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none", !n.read && "bg-accent/40")}
                            >
                              <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", n.read ? "bg-muted text-muted-foreground" : "bg-primary/12 text-primary")}>
                                <Icon className="size-4" aria-hidden />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={cn("block truncate text-sm leading-tight", n.read ? "font-normal" : "font-semibold")}>{n.title}</span>
                                {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>}
                                <span className="mt-1 block text-[11px] text-muted-foreground tabular-nums">{ago(n.ago)}</span>
                              </span>
                              {!n.read && <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
                            </button>
                            <button
                              type="button"
                              aria-label={`Dismiss ${n.title}`}
                              onClick={() => set(items.filter((x) => x.id !== n.id))}
                              className="absolute end-1 top-1.5 flex size-8 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 group-hover:opacity-100 max-sm:opacity-100"
                            >
                              <X className="size-3.5" />
                            </button>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                </section>
              ))}
              {grouped.length === 0 && (
                <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-muted-foreground">
                  <BellOff className="size-7 opacity-50" />
                  <p className="text-sm">{tab === "unread" ? "You're all caught up" : "No notifications"}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
